import { createYouTubeChunks } from "../../services/youtubeChunkService.js";

const sampleSegments = [
  { text: "React is a JavaScript library.", offset: 0, duration: 3 },
  { text: "It helps build user interfaces.", offset: 3, duration: 4 },
  { text: "Components are reusable.", offset: 7, duration: 3 },
];

const chunks = createYouTubeChunks(sampleSegments);

console.log(JSON.stringify(chunks, null, 2));
