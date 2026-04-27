import type { UploadCompleteResponseType, UploadUrlResponseType } from "@syncwaves/shared";
import { GetUploadUrlSchema, UploadCompleteSchema } from "@syncwaves/shared";
import type { BunServer } from "@/utils/websocket";
import { globalManager } from "@/managers";
import { errorResponse, jsonResponse, sendBroadcast } from "@/utils/responses";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

const UPLOADS_DIR = join(import.meta.dir, "../../../../uploads");

import { mkdirSync } from "node:fs";

// Ensure uploads directory exists
mkdirSync(UPLOADS_DIR, { recursive: true });

/**
 * Step 1 — client asks for an "upload token" with file metadata.
 * We just echo back a fake local "presigned URL" that points to our own server.
 */
export const handleGetPresignedURL = async (req: Request) => {
  if (req.method !== "POST") return errorResponse("Method not allowed", 405);

  const body: unknown = await req.json();
  const parseResult = GetUploadUrlSchema.safeParse(body);
  if (!parseResult.success) {
    return errorResponse(`Invalid request: ${parseResult.error.message}`, 400);
  }

  const { roomId, fileName } = parseResult.data;

  const room = globalManager.getRoom(roomId);
  if (!room) return errorResponse("Room not found", 404);

  // Sanitise filename
  const safeFileName = `${Date.now()}-${fileName.replace(/[^a-zA-Z0-9._-]/g, "_")}`;

  // "uploadUrl" is our own server endpoint; "publicUrl" is where the file will be served from
  const uploadUrl = `http://localhost:8080/upload/local?file=${encodeURIComponent(safeFileName)}&room=${encodeURIComponent(roomId)}`;
  const publicUrl = `http://localhost:8080/audio/${encodeURIComponent(roomId)}/${encodeURIComponent(safeFileName)}`;

  const response: UploadUrlResponseType = { uploadUrl, publicUrl };
  return jsonResponse(response);
};

/**
 * Receives the raw file bytes PUT by the client and saves them to disk.
 */
export const handleLocalUpload = async (req: Request) => {
  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "PUT, OPTIONS",
    "Access-Control-Allow-Headers": "*",
  };

  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== "PUT") return errorResponse("Method not allowed", 405);

  const url = new URL(req.url);
  const fileName = url.searchParams.get("file");
  const roomId = url.searchParams.get("room");

  if (!fileName || !roomId) return errorResponse("Missing file or room param", 400);

  const roomDir = join(UPLOADS_DIR, roomId);
  await mkdir(roomDir, { recursive: true });

  const filePath = join(roomDir, fileName);
  const bytes = await req.arrayBuffer();
  await Bun.write(filePath, bytes);

  console.log(`✅ Saved uploaded file: ${filePath}`);
  return new Response("OK", { status: 200, headers: corsHeaders });
};

/**
 * Step 3 — client notifies upload finished; broadcast new source to room.
 */
export const handleUploadComplete = async (req: Request, server: BunServer) => {
  if (req.method !== "POST") return errorResponse("Method not allowed", 405);

  const body: unknown = await req.json();
  const parseResult = UploadCompleteSchema.safeParse(body);
  if (!parseResult.success) {
    return errorResponse(`Invalid request: ${parseResult.error.message}`, 400);
  }

  const { roomId, publicUrl } = parseResult.data;

  const room = globalManager.getRoom(roomId);
  if (!room) return errorResponse("Room not found", 404);

  const sources = room.addAudioSource({ url: publicUrl });

  console.log(`📢 Broadcast new audio to room ${roomId}: ${publicUrl}`);

  sendBroadcast({
    server,
    roomId,
    message: {
      type: "ROOM_EVENT",
      event: { type: "SET_AUDIO_SOURCES", sources },
    },
  });

  const response: UploadCompleteResponseType = { success: true };
  return jsonResponse(response);
};

/**
 * Serves uploaded audio files from disk.
 */
export const handleServeUploadedAudio = async (pathname: string) => {
  // pathname: /audio/<roomId>/<fileName>
  const parts = pathname.replace(/^\/audio\//, "").split("/");
  if (parts.length < 2) return errorResponse("Not found", 404);

  const [roomId, ...fileParts] = parts;
  const fileName = fileParts.join("/");

  const filePath = join(UPLOADS_DIR, decodeURIComponent(roomId), decodeURIComponent(fileName));
  const file = Bun.file(filePath);

  if (!(await file.exists())) return errorResponse("File not found", 404);

  return new Response(file, {
    headers: {
      "Content-Type": file.type || "audio/mpeg",
      "Access-Control-Allow-Origin": "*",
    },
  });
};
