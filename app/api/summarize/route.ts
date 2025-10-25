import { NextResponse } from "next/server"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const MAX_CHUNKS = 8
const CHUNK_SIZE = 2000
const CHUNK_OVERLAP = 200

function chunkText(text: string, size: number, overlap: number) {
  const chunks: string[] = []
  let i = 0
  while (i < text.length) {
    const end = Math.min(i + size, text.length)
    chunks.push(text.slice(i, end))
    if (end === text.length) break
    i = end - overlap
    if (i < 0) i = 0
  }
  return chunks
}

async function groqSummarize(prompt: string) {
  const apiKey = process.env.GROQ_API_KEY
  if (!apiKey) throw new Error("GROQ_API_KEY not configured")

  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "llama3-70b-8192",
      messages: [
        { role: "system", content: "You are a helpful assistant that writes concise, factual report summaries." },
        { role: "user", content: prompt },
      ],
      temperature: 0.2,
    }),
  })

  if (!res.ok) {
    const txt = await res.text().catch(() => "")
    throw new Error(`Groq API error ${res.status}: ${txt}`)
  }

  const json = (await res.json()) as any
  const content: string | undefined = json?.choices?.[0]?.message?.content
  if (!content) throw new Error("Groq returned empty response")
  return content.trim()
}

export async function POST(req: Request) {
  try {
    const form = await req.formData()
    const file = form.get("file") as File | null

    if (!file) return NextResponse.json({ error: "No PDF uploaded" }, { status: 400 })

    const arrayBuffer = await file.arrayBuffer()
    const pdfBuffer = Buffer.from(arrayBuffer)

    const pdfParse = (await import("pdf-parse")).default as any
    const data = await pdfParse(pdfBuffer)

    const rawText: string = (data?.text ?? "").replace(/\u0000/g, " ")
    const text = rawText.trim()

    if (!text) return NextResponse.json({ error: "No readable text found in the PDF." }, { status: 400 })

    const chunks = chunkText(text, CHUNK_SIZE, CHUNK_OVERLAP).slice(0, MAX_CHUNKS)

    let summary = ""
    if (chunks.length > 0) {
      for (let i = 0; i < chunks.length; i++) {
        const prompt = `You are summarizing a report progressively. Maintain a concise 3-5 sentence summary covering purpose, key findings, and actionable outcomes. Update the summary based on the new excerpt.\n\nCurrent summary:\n${summary || "(none)"}\n\nNew excerpt:\n${chunks[i]}\n\nReturn only the updated summary (max 5 sentences).`
        summary = await groqSummarize(prompt)
      }
    } else {
      const prompt = `Summarize the following text in 3-5 clear, concise sentences capturing the main ideas.\n\n${text.slice(0, 6000)}`
      summary = await groqSummarize(prompt)
    }

    return NextResponse.json({
      summary,
      meta: {
        fileName: file.name,
        totalChars: text.length,
        chunksUsed: chunks.length,
        chunkSize: CHUNK_SIZE,
      },
    })
  } catch (err: any) {
    console.error("Error summarizing PDF:", err)
    return NextResponse.json({ error: err?.message || "Internal Server Error" }, { status: 500 })
  }
}
