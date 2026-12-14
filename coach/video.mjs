// Load the decoder and model only after the user picks a file.
const assets = new URL('./vendor/', import.meta.url);
const MEDIA = new URL('mediabunny.min.mjs', assets).href;

async function createPose() {
  const { FilesetResolver, PoseLandmarker } = await import('./vendor/vision.mjs');
  const files = await FilesetResolver.forVisionTasks(new URL('wasm', assets).href);
  return PoseLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: new URL('pose.task', assets).href, delegate: 'CPU' },
    runningMode: 'VIDEO',
    numPoses: 1,
    outputSegmentationMasks: false,
  });
}

// Keep all 33 points for instant scrubbing and changing exercises without re-running the model.
function pack(points) {
  if (!points) return null;
  const data = new Int16Array(33 * 3);
  points.forEach(({ x, y, visibility }, i) => {
    data[i * 3] = Math.round(x * 10000);
    data[i * 3 + 1] = Math.round(y * 10000);
    data[i * 3 + 2] = Math.round(visibility * 100);
  });
  return data;
}

function seek(video, time, signal) {
  return new Promise((resolve, reject) => {
    const finish = () => {
      clearTimeout(timer);
      video.removeEventListener('seeked', done);
      signal.removeEventListener('abort', fail);
    };
    const done = () => { finish(); resolve(); };
    const fail = () => { finish(); reject(new Error('影片定位失败，请改用 H.264 编码的 MP4 影片。')); };
    const timer = setTimeout(fail, 12000);
    video.addEventListener('seeked', done);
    signal.addEventListener('abort', fail);
    video.currentTime = time;
  });
}

// Without WebCodecs, use MP4/MOV presentation timestamps, including variable frame rates.
// Seek inside each frame, avoiding rounding onto the preceding frame in Safari.
async function* nativeFrames(media, track, video, signal) {
  const packets = new media.EncodedPacketSink(track);
  const times = [];
  for await (const packet of packets.packets(undefined, undefined, { metadataOnly: true })) {
    signal.throwIfAborted();
    times.push(packet.timestamp);
  }
  times.sort((a, b) => a - b);
  for (let i = 0; i < times.length; i++) {
    signal.throwIfAborted();
    const start = Math.max(0, times[i]);
    const end = Math.min(times[i + 1] ?? video.duration, video.duration);
    if (start >= end) continue;
    await seek(video, (start + end) / 2, signal);
    yield { timestamp: start, canvas: video };
  }
}

async function* frames(media, track, video, canvas, signal) {
  if (window.VideoDecoder && await track.canDecode().catch(() => false)) {
    const sink = new media.CanvasSink(track, {
      width: canvas.width, height: canvas.height, fit: 'fill', poolSize: 2,
    });
    try {
      yield* sink.canvases();
      return;
    } catch (error) {
      signal.throwIfAborted();
      console.warn('WebCodecs 解码中断，切换至浏览器逐帧定位', error);
    }
  }
  yield* nativeFrames(media, track, video, signal);
}

export async function analyze(file, video, canvas, signal, progress) {
  let pose;
  let input;
  try {
    const media = await import(MEDIA);
    signal.throwIfAborted();
    pose = await createPose();
    signal.throwIfAborted();
    input = new media.Input({ formats: [media.MP4, media.QTFF], source: new media.BlobSource(file) });
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error('未找到影片画面，请重新选择 MP4 或 MOV。');
    const scale = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d', { alpha: false });
    const result = [];
    let lastTime = -1;
    let update = 0;
    for await (const frame of frames(media, track, video, canvas, signal)) {
      signal.throwIfAborted();
      const time = Math.max(0, frame.timestamp);
      if (time <= lastTime || time >= video.duration) continue;
      lastTime = time;
      ctx.drawImage(frame.canvas, 0, 0, canvas.width, canvas.height);
      const detection = pose.detectForVideo(canvas, time * 1000);
      const data = pack(detection.landmarks[0]);
      result.push({ time, data });
      // Yield to input and painting even when decoding is faster than playback.
      if (performance.now() - update > 48) {
        progress(time, data, result.length);
        update = performance.now();
        await new Promise(resolve => setTimeout(resolve, 0));
      }
    }
    if (!result.length) throw new Error('无法解码影片，请改用 H.264 编码的 MP4。');
    return result;
  } catch (error) {
    if (!pose) throw new Error('模型加载失败，请检查网络和 Safari 的 WebGL 支持后重试。', { cause: error });
    throw error;
  } finally {
    pose?.close();
    input?.dispose();
  }
}
