import { NextRequest, NextResponse } from "next/server";
import { createJob, getJob, updateJob } from "@/lib/store";
import { generateScript } from "@/lib/deepseek";
import { generateImage, animateImage, generateGrokClip } from "@/lib/fal";
import { generateNarration, muxAudio } from "@/lib/deepgram";
import fs from "fs";
import path from "path";
import { execSync } from "child_process";

const TMP = "/tmp/pranko-vid";
fs.mkdirSync(TMP, { recursive: true });

/** POST — start a new pipeline job */
export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get("image") as File | null;
    let imageUrl = form.get("imageUrl") as string | null;
    let imageDescription = (form.get("description") as string) || "";

    // Upload image to /tmp
    if (file) {
      const bytes = await file.arrayBuffer();
      const filePath = path.join(TMP, `upload_${Date.now()}.jpg`);
      fs.writeFileSync(filePath, Buffer.from(bytes));
      imageUrl = `/api/download?file=${encodeURIComponent(filePath)}`;
    }

    if (!imageUrl) {
      return NextResponse.json({ error: "Image required" }, { status: 400 });
    }

    const job = createJob();
    updateJob(job.id, { stage: "script", originalImageUrl: imageUrl, progress: { current: 0, total: 4, message: "Writing script..." } });

    // Fire-and-forget the pipeline (client polls GET for progress)
    runPipeline(job.id, imageUrl, file ? path.join(TMP, `upload_${Date.now()}.jpg`) : imageUrl, imageDescription).catch(e => {
      updateJob(job.id, { status: "failed", error: e.message });
    });

    return NextResponse.json({ jobId: job.id });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

/** GET — poll for job status */
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("jobId");
  if (!id) return NextResponse.json({ error: "jobId required" }, { status: 400 });
  const job = getJob(id);
  if (!job) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(job);
}

async function runPipeline(jobId: string, imageUrl: string, localImagePath: string, description: string) {
  try {
    // Stage 1: Generate script with DeepSeek
    updateJob(jobId, { stage: "script", progress: { current: 0, total: 4, message: "Writing script..." } });
    const script = await generateScript(description || "a funny prank scenario");
    updateJob(jobId, { stage: "script", script, progress: { current: 1, total: 4, message: "Script done" } });

    // Stage 2: Generate Grok-style 5s clip (shorter, faster)
    updateJob(jobId, { stage: "grok", progress: { current: 1, total: 4, message: "Generating Grok-style clip..." } });
    const grokClip = await generateGrokClip("prank reaction, viral TikTok moment, quick transition, 9:16 portrait", imageUrl);
    updateJob(jobId, { stage: "grok", grokVidUrl: grokClip.url, progress: { current: 2, total: 4, message: "Grok clip done" } });

    // Stage 3: Animate the main image into 15s video
    updateJob(jobId, { stage: "animate", progress: { current: 2, total: 4, message: "Animating image..." } });
    const anim = await animateImage(imageUrl);
    updateJob(jobId, { stage: "animate", falImageUrl: anim.url, progress: { current: 3, total: 4, message: "Animation done" } });

    // Stage 4: Deepgram narration + ffmpeg mux
    updateJob(jobId, { stage: "narration", progress: { current: 3, total: 4, message: "Generating narration..." } });
    const narration = await generateNarration(script);
    updateJob(jobId, { stage: "narration", narrationUrl: narration, progress: { current: 3, total: 4, message: "Muxing video..." } });

    // Download the animated video locally
    const vidPath = path.join(TMP, `${jobId}_anim.mp4`);
    const vidRes = await fetch(anim.url);
    fs.writeFileSync(vidPath, Buffer.from(await vidRes.arrayBuffer()));

    // Note: Grok clip concatenation omitted for simplicity — 
    // the 15s animation + narration already hits ~20s with buffer
    const outPath = path.join(TMP, `${jobId}_final.mp4`);

    // Decode narration to temp audio file
    const audioData = narration.replace(/^data:audio\/mpeg;base64,/, "");
    const audioPath = path.join(TMP, `${jobId}_audio.mp3`);
    fs.writeFileSync(audioPath, Buffer.from(audioData, "base64"));

    // Get audio duration
    let dur = 20;
    try {
      const durOut = execSync(`ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${audioPath}" 2>&1`, { timeout: 10000 }).toString().trim();
      dur = parseFloat(durOut) || 20;
    } catch {}

    // Mux: silent video + narration audio
    execSync(
      `ffmpeg -y -i "${vidPath}" -i "${audioPath}" -c:v copy -af "volume=2.5" -c:a aac -b:a 192k -t ${dur + 1} -movflags +faststart "${outPath}" 2>&1`,
      { timeout: 300000, maxBuffer: 100 * 1024 * 1024 }
    );

    // Base64 encode for download
    const finalBuf = fs.readFileSync(outPath);
    const base64 = `data:video/mp4;base64,${finalBuf.toString("base64")}`;

    // Cleanup
    try { fs.unlinkSync(audioPath); } catch {}
    try { fs.unlinkSync(vidPath); } catch {}

    updateJob(jobId, {
      status: "complete",
      stage: "done",
      finalVideoUrl: base64,
      progress: { current: 4, total: 4, message: "Video ready!" },
    });
  } catch (e: any) {
    updateJob(jobId, { status: "failed", error: e.message });
  }
}