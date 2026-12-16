const LIBRARY='https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/dist/face-api.js';
export const MODEL_ROOT='https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/model';
let loadPromise;

function loadScript(src){return new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=src;script.crossOrigin='anonymous';script.onload=resolve;script.onerror=()=>reject(new Error('The browser vision library could not load. Check your connection and try again.'));document.head.append(script);});}
export async function loadModels(onProgress=()=>{}){
  if(!window.faceapi)await(loadPromise??=(async()=>{try{await loadScript(LIBRARY);}catch{loadPromise=null;throw new Error('Could not load the browser vision library. Try again when you have a stable connection.');}})());
  const api=window.faceapi;
  if(!api.nets.tinyFaceDetector.isLoaded){onProgress('Loading face detector…');await api.nets.tinyFaceDetector.loadFromUri(MODEL_ROOT);}
  if(!api.nets.faceLandmark68TinyNet.isLoaded){onProgress('Loading face landmarks…');await api.nets.faceLandmark68TinyNet.loadFromUri(MODEL_ROOT);}
  if(!api.nets.faceRecognitionNet.isLoaded){onProgress('Loading the optional session consistency model…');await api.nets.faceRecognitionNet.loadFromUri(MODEL_ROOT);}
  return api;
}

export async function findFaces(video){const api=window.faceapi;if(!api||video.readyState<2)return[];const options=new api.TinyFaceDetectorOptions({inputSize:320,scoreThreshold:.45});return api.detectAllFaces(video,options).withFaceLandmarks(true).withFaceDescriptors();}
export async function captureReference(video){const faces=await findFaces(video);if(faces.length!==1)throw new Error(faces.length?'Make sure only one face is visible, then try again.':'No face found. Face the camera and check the lighting.');return faces[0].descriptor;}
export function compareReference(descriptor,reference){if(!descriptor||!reference)return null;return window.faceapi.euclideanDistance(descriptor,reference);}
export function readHeadPose(landmarks){const p=landmarks?.positions;if(!p||p.length<68)return null;const faceWidth=p[45].x-p[36].x,faceHeight=p[8].y-((p[36].y+p[45].y)/2);if(faceWidth<1||faceHeight<1)return null;const eyeCenter={x:(p[36].x+p[45].x)/2,y:(p[36].y+p[45].y)/2};return{yaw:(p[30].x-eyeCenter.x)/faceWidth*90,pitch:(p[30].y-(eyeCenter.y+p[8].y)/2)/faceHeight*90};}
export function drawFaceBoxes(video,canvas,faces){if(!video||!canvas||video.readyState<2)return;const width=canvas.width=video.videoWidth||640,height=canvas.height=video.videoHeight||480,ctx=canvas.getContext('2d');ctx.clearRect(0,0,width,height);ctx.lineWidth=3;ctx.font='600 14px DM Mono,monospace';faces.forEach((face,index)=>{const box=face.detection.box;ctx.strokeStyle=faces.length>1?'#e39a68':'#70ab86';ctx.strokeRect(box.x,box.y,box.width,box.height);ctx.fillStyle=faces.length>1?'#e39a68':'#70ab86';ctx.fillText(`FACE ${index+1}`,box.x,Math.max(18,box.y-8));});}
