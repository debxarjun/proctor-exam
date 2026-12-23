const VERSION = '1.7.15';
const LIBRARY = `https://cdn.jsdelivr.net/npm/@vladmandic/face-api@${VERSION}/dist/face-api.js`;
export const MODEL_ROOT = `https://cdn.jsdelivr.net/npm/@vladmandic/face-api@${VERSION}/model`;

let scriptPromise = null;
let coreModelsPromise = null;
let optionalDescriptorPromise = null;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const timeout = window.setTimeout(() => {
      script.remove();
      reject(new Error('The browser vision library timed out while loading. Check your connection and try again.'));
    }, 20000);
    script.src = src;
    script.crossOrigin = 'anonymous';
    script.onload = () => {
      window.clearTimeout(timeout);
      resolve();
    };
    script.onerror = () => {
      window.clearTimeout(timeout);
      script.remove();
      reject(new Error('The browser vision library could not load. Check your connection and try again.'));
    };
    document.head.append(script);
  });
}

export async function loadModels(onProgress = () => {}) {
  if (!window.faceapi) {
    scriptPromise ??= loadScript(LIBRARY).catch((error) => {
      scriptPromise = null;
      throw error;
    });
    await scriptPromise;
  }

  const api = window.faceapi;
  coreModelsPromise ??= (async () => {
    if (!api.nets.tinyFaceDetector.isLoaded) {
      onProgress('Loading face detector…');
      await api.nets.tinyFaceDetector.loadFromUri(MODEL_ROOT);
    }
    if (!api.nets.faceLandmark68TinyNet.isLoaded) {
      onProgress('Loading face landmarks…');
      await api.nets.faceLandmark68TinyNet.loadFromUri(MODEL_ROOT);
    }
  })().catch((error) => {
    coreModelsPromise = null;
    throw new Error(`The face check could not finish loading: ${error.message || 'model files unavailable'}`);
  });

  await coreModelsPromise;

  if (!api.nets.faceRecognitionNet.isLoaded && !optionalDescriptorPromise) {
    onProgress('Face check ready. Optional similarity model is loading in the background…');
    optionalDescriptorPromise = api.nets.faceRecognitionNet.loadFromUri(MODEL_ROOT).catch((error) => {
      optionalDescriptorPromise = null;
      console.warn('Optional face consistency model unavailable; landmark comparison remains active.', error);
    });
  }

  return api;
}

export async function findFaces(video) {
  const api = window.faceapi;
  if (!api || video.readyState < 2) return [];
  const options = new api.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.45 });
  const landmarksTask = api.detectAllFaces(video, options).withFaceLandmarks(true);
  return api.nets.faceRecognitionNet.isLoaded
    ? landmarksTask.withFaceDescriptors()
    : landmarksTask;
}

function normalizedLandmarks(face) {
  const positions = face?.landmarks?.positions;
  const box = face?.detection?.box;
  if (!positions?.length || !box?.width || !box?.height) return null;
  return positions.flatMap((point) => [
    (point.x - box.x) / box.width,
    (point.y - box.y) / box.height,
  ]);
}

export async function captureReference(video) {
  const faces = await findFaces(video);
  if (faces.length !== 1) {
    throw new Error(faces.length
      ? 'Make sure only one face is visible, then try again.'
      : 'No face found. Face the camera and check the lighting.');
  }

  const face = faces[0];
  const geometry = normalizedLandmarks(face);
  if (!geometry) throw new Error('Face landmarks are not ready yet. Keep your full face in frame and try again.');
  return { descriptor: face.descriptor || null, geometry };
}

export function compareReference(face, reference) {
  if (!face || !reference) return null;
  if (face.descriptor && reference.descriptor) {
    return window.faceapi.euclideanDistance(face.descriptor, reference.descriptor);
  }

  const current = normalizedLandmarks(face);
  if (!current || !reference.geometry || current.length !== reference.geometry.length) return null;
  const squaredError = current.reduce((sum, value, index) => sum + (value - reference.geometry[index]) ** 2, 0);
  return Math.sqrt(squaredError / current.length) * 4;
}

export function readHeadPose(landmarks) {
  const positions = landmarks?.positions;
  if (!positions || positions.length < 68) return null;
  const faceWidth = positions[45].x - positions[36].x;
  const faceHeight = positions[8].y - ((positions[36].y + positions[45].y) / 2);
  if (faceWidth < 1 || faceHeight < 1) return null;
  const eyeCenter = {
    x: (positions[36].x + positions[45].x) / 2,
    y: (positions[36].y + positions[45].y) / 2,
  };
  return {
    yaw: (positions[30].x - eyeCenter.x) / faceWidth * 90,
    pitch: (positions[30].y - (eyeCenter.y + positions[8].y) / 2) / faceHeight * 90,
  };
}

export function drawFaceBoxes(video, canvas, faces) {
  if (!video || !canvas || video.readyState < 2) return;
  const width = canvas.width = video.videoWidth || 640;
  const height = canvas.height = video.videoHeight || 480;
  const context = canvas.getContext('2d');
  if (!context) return;
  context.clearRect(0, 0, width, height);
  context.lineWidth = 3;
  context.font = '600 14px DM Mono,monospace';
  faces.forEach((face, index) => {
    const box = face.detection.box;
    context.strokeStyle = faces.length > 1 ? '#e39a68' : '#70ab86';
    context.fillStyle = context.strokeStyle;
    context.strokeRect(box.x, box.y, box.width, box.height);
    context.fillText(`FACE ${index + 1}`, box.x, Math.max(18, box.y - 8));
  });
}

