import qdrant from "./qdrant.js";

const COLLECTION_NAME = "recallit_knowledge";

export const createRecallItIndexes = async () => {
  const indexes = [
    { field: "userId", type: "keyword" },
    { field: "documentId", type: "keyword" },
    { field: "topic", type: "keyword" },
    { field: "sourceType", type: "keyword" },
    { field: "createdAt", type: "datetime" },
  ];

  await qdrant.createPayloadIndex("recallit_knowledge", {
    field_name: "mongoMemoryId",
    field_schema: "keyword",
    wait: true,
  });

  console.log("mongoMemoryId payload index created!");

  for (const index of indexes) {
    await qdrant.createPayloadIndex(COLLECTION_NAME, {
      field_name: index.field,
      field_schema: index.type,
    });
  }

  console.log("RecallIt payload indexes created!");



  await qdrant.createPayloadIndex(COLLECTION_NAME, {
    field_name: "mongoVideoId",
    field_schema: "keyword",
    wait: true,
  });
};
