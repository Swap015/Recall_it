import { refreshSession } from "./api";

export async function streamAnswer(payload, onEvent, signal) {
  const url = `${import.meta.env.VITE_API_URL.replace(/\/$/, "")}/documents/ask/stream`;
  const request = () =>
    fetch(url, {
      method: "POST",
      credentials: "include",
      signal,
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify(payload),
    });
  const expire = () => window.dispatchEvent(new Event("session-expired"));
  let response = await request();
  if (response.status === 401) {
    const error = await response.json().catch(() => ({}));
    if (error.code === "ACCESS_TOKEN_EXPIRED") {
      try {
        await refreshSession();
      } catch (err) {
        if (err.response?.status === 401) expire();
        throw err;
      }
      signal?.throwIfAborted();
      response = await request();
    } else {
      if (["INVALID_TOKEN", "SESSION_EXPIRED"].includes(error.code)) expire();
      throw new Error(error.message || "Authentication failed.");
    }
  }
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    if (response.status === 401) expire();
    throw new Error(error.message || `Request failed: ${response.status}`);
  }
  if (
    !response.body ||
    !response.headers.get("content-type")?.includes("text/event-stream")
  ) {
    throw new Error("Expected a streaming response.");
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) throw new Error("Stream ended before completion.");
      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split("\n\n");
      buffer = events.pop() || "";
      for (const event of events) {
        if (!event.startsWith("data: ")) continue;
        const data = JSON.parse(event.slice(6));
        if (data.type === "error") throw new Error(data.message);
        onEvent(data);
        if (data.type === "done") return data;
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
