import { QdrantClient } from "@qdrant/js-client-rest";
import "dotenv/config";

const { QDRANT_CLUSTER, QDRANT_API_KEY } = process.env;

// Validate environment variables
if (!QDRANT_CLUSTER || !QDRANT_API_KEY) {
  throw new Error(
    "Missing required Qdrant environment variables.",
  );
}

// Initialize Qdrant client
const qdrant = new QdrantClient({
  url: QDRANT_CLUSTER,
  apiKey: QDRANT_API_KEY,
  checkCompatibility: true,
});

export default qdrant;