/* MI-GAN 512 inpainting worker. Frames stay on-device. */
importScripts("/subtitle-remover/ort/ort.all.min.js");

const MODEL_URL = "/subtitle-remover/models/migan-512-generator.onnx";
const SIZE = 512;
let session = null;
let initPromise = null;

function ortApi() {
  return self.ort;
}

async function init() {
  if (session) return;
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const ort = ortApi();
    ort.env.wasm.wasmPaths = "/subtitle-remover/ort/";
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.simd = true;
    const response = await fetch(MODEL_URL);
    if (!response.ok) throw new Error("MI-GAN model download failed");
    const model = await response.arrayBuffer();
    const providers = [];
    let hasWebGPU = false;
    if (self.navigator?.gpu) {
      try {
        hasWebGPU = Boolean(await self.navigator.gpu.requestAdapter());
      } catch {
        hasWebGPU = false;
      }
    }
    if (hasWebGPU) providers.push("webgpu");
    providers.push("wasm");
    session = await ort.InferenceSession.create(model, {
      executionProviders: providers,
      graphOptimizationLevel: "all",
    });
    self.postMessage({
      type: "ready",
      providers,
      inputNames: session.inputNames,
      outputNames: session.outputNames,
      gpu: hasWebGPU,
    });
  })();
  return initPromise;
}

function makeMaskCanvas(width, height) {
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  context.fillStyle = "#000";
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#fff";
  return { canvas, context };
}

function expandRect(region, width, height) {
  const x = Math.max(0, Math.min(width, Math.round(region.x * width)));
  const y = Math.max(0, Math.min(height, Math.round(region.y * height)));
  const w = Math.max(1, Math.min(width - x, Math.round(region.width * width)));
  const h = Math.max(1, Math.min(height - y, Math.round(region.height * height)));
  // Slightly expand the hole so antialiased glyph edges are also repaired.
  const pad = Math.max(2, Math.round(Math.min(w, h) * 0.06));
  const left = Math.max(0, x - pad);
  const top = Math.max(0, y - pad);
  const right = Math.min(width, x + w + pad);
  const bottom = Math.min(height, y + h + pad);
  return { x: left, y: top, w: right - left, h: bottom - top };
}

/**
 * One region -> a 512 context crop. The generator receives RGB + mask
 * concatenated as a single NCHW tensor. Pixels are normalized to [-1, 1].
 */
async function inpaintRegion(source, region) {
  const { canvas: maskCanvas, context: maskContext } = makeMaskCanvas(
    source.width,
    source.height,
  );
  const box = expandRect(region, source.width, source.height);
  maskContext.fillRect(box.x, box.y, box.w, box.h);

  const side = Math.max(box.w, box.h);
  const pad = Math.round(side * 0.25);
  const cropSize = Math.min(
    Math.max(side + pad * 2, 64),
    Math.min(source.width, source.height),
  );
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const cropX = Math.max(0, Math.min(source.width - cropSize, Math.round(cx - cropSize / 2)));
  const cropY = Math.max(0, Math.min(source.height - cropSize, Math.round(cy - cropSize / 2)));

  const imageCanvas = new OffscreenCanvas(SIZE, SIZE);
  const imageContext = imageCanvas.getContext("2d");
  imageContext.drawImage(source, cropX, cropY, cropSize, cropSize, 0, 0, SIZE, SIZE);
  const smallMask = new OffscreenCanvas(SIZE, SIZE);
  const smallMaskContext = smallMask.getContext("2d");
  smallMaskContext.drawImage(maskCanvas, cropX, cropY, cropSize, cropSize, 0, 0, SIZE, SIZE);

  const imageData = imageContext.getImageData(0, 0, SIZE, SIZE).data;
  const maskData = smallMaskContext.getImageData(0, 0, SIZE, SIZE).data;
  const input = new Float32Array(4 * SIZE * SIZE);
  const plane = SIZE * SIZE;
  for (let i = 0, p = 0; i < plane; i += 1, p += 4) {
    // White selection = hole; MI-GAN expects 1 for known pixels.
    const known = maskData[p] > 127 ? 0 : 1;
    // MI-GAN input layout: [mask - 0.5, image * mask] (CHW).
    input[i] = known - 0.5;
    input[i + plane] = (imageData[p] / 127.5 - 1) * known;
    input[i + 2 * plane] = (imageData[p + 1] / 127.5 - 1) * known;
    input[i + 3 * plane] = (imageData[p + 2] / 127.5 - 1) * known;
  }

  const ort = ortApi();
  const tensor = new ort.Tensor("float32", input, [1, 4, SIZE, SIZE]);
  const feeds = {};
  feeds[session.inputNames[0]] = tensor;
  const output = await session.run(feeds);
  const out = output[session.outputNames[0]];
  const outputData = out.data;
  if (!outputData || out.dims?.[1] !== 3) {
    throw new Error("MI-GAN returned an unexpected output");
  }

  const outCanvas = new OffscreenCanvas(SIZE, SIZE);
  const outContext = outCanvas.getContext("2d");
  const outImage = outContext.createImageData(SIZE, SIZE);
  for (let i = 0, p = 0; i < plane; i += 1, p += 4) {
    outImage.data[p] = Math.max(0, Math.min(255, Math.round((outputData[i] + 1) * 127.5)));
    outImage.data[p + 1] = Math.max(0, Math.min(255, Math.round((outputData[i + plane] + 1) * 127.5)));
    outImage.data[p + 2] = Math.max(0, Math.min(255, Math.round((outputData[i + 2 * plane] + 1) * 127.5)));
    outImage.data[p + 3] = 255;
  }
  outContext.putImageData(outImage, 0, 0);

  return { box, cropX, cropY, cropSize, outCanvas };
}

async function handleInpaint(message) {
  await init();
  const image = message.image;
  if (!(image instanceof ImageBitmap) && !(image instanceof OffscreenCanvas)) {
    throw new Error("Invalid frame");
  }
  const width = image.width;
  const height = image.height;
  const source = new OffscreenCanvas(width, height);
  const sourceCtx = source.getContext("2d");
  sourceCtx.drawImage(image, 0, 0);
  if ("close" in image) image.close();
  const regions = Array.isArray(message.regions) ? message.regions : [];
  if (!regions.length) throw new Error("No regions selected");
  for (let index = 0; index < regions.length; index += 1) {
    const result = await inpaintRegion(source, regions[index]);
    const ctx = source.getContext("2d");
    // Blend only the hole box; context from the 512 crop is scaled back.
    const sx = result.box.x - result.cropX;
    const sy = result.box.y - result.cropY;
    const scale = result.cropSize / SIZE;
    ctx.drawImage(
      result.outCanvas,
      sx / scale,
      sy / scale,
      result.box.w / scale,
      result.box.h / scale,
      result.box.x,
      result.box.y,
      result.box.w,
      result.box.h,
    );
    self.postMessage({ type: "progress", id: message.id, value: (index + 1) / regions.length });
  }
  const result = source.transferToImageBitmap();
  self.postMessage({ type: "done", id: message.id, image: result }, [result]);
}

self.onmessage = async (event) => {
  const data = event.data;
  if (!data) return;
  try {
    if (data.type === "init") {
      await init();
      return;
    }
    if (data.type === "inpaint") {
      await handleInpaint(data);
    }
  } catch (error) {
    self.postMessage({
      type: "error",
      id: data.id,
      message: error instanceof Error ? error.message : String(error),
    });
  }
};
