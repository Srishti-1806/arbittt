"use client"

import React, { useEffect, useMemo, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Mic, Square, Play, Trash2, Save, Stethoscope, UploadCloud } from "lucide-react"

interface RecordingMeta {
  id: string
  createdAt: number
  durationMs: number
  note?: string
}

interface DoctorProfile {
  id: string
  name: string
  profileText: string
  createdAt: number
}

// Simple IndexedDB helpers
function openDB(name: string, store: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains("heartbeats")) db.createObjectStore("heartbeats")
      if (!db.objectStoreNames.contains("doctors")) db.createObjectStore("doctors", { keyPath: "id" })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function idbSet(store: string, key: IDBValidKey, value: any) {
  const db = await openDB("ai-stethoscope", store)
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(store, "readwrite")
    const req = tx.objectStore(store).put(value, key)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
  })
}

async function idbGet(store: string, key: IDBValidKey) {
  const db = await openDB("ai-stethoscope", store)
  return new Promise<any>((resolve, reject) => {
    const tx = db.transaction(store, "readonly")
    const req = tx.objectStore(store).get(key)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function idbDelete(store: string, key: IDBValidKey) {
  const db = await openDB("ai-stethoscope", store)
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(store, "readwrite")
    const req = tx.objectStore(store).delete(key)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
  })
}

async function idbList(store: string) {
  const db = await openDB("ai-stethoscope", store)
  return new Promise<{ key: IDBValidKey; value: any }[]>((resolve, reject) => {
    const tx = db.transaction(store, "readonly")
    const req = tx.objectStore(store).openCursor()
    const out: { key: IDBValidKey; value: any }[] = []
    req.onsuccess = () => {
      const cursor = req.result
      if (cursor) {
        out.push({ key: cursor.key, value: cursor.value })
        cursor.continue()
      } else resolve(out)
    }
    req.onerror = () => reject(req.error)
  })
}

export default function AIStethoscope() {
  const [isRecording, setIsRecording] = useState(false)
  const [recordings, setRecordings] = useState<RecordingMeta[]>([])
  const [note, setNote] = useState("")
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<BlobPart[]>([])
  const startTimeRef = useRef<number>(0)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null)
  const rafRef = useRef<number | null>(null)

  useEffect(() => {
    // load recordings list
    ;(async () => {
      const rows = await idbList("heartbeats")
      const metas: RecordingMeta[] = []
      for (const row of rows) {
        const meta = (await idbGet("heartbeats", `${row.key}-meta`)) as RecordingMeta | undefined
        if (meta) metas.push(meta)
      }
      metas.sort((a, b) => b.createdAt - a.createdAt)
      setRecordings(metas)
    })()
  }, [])

  const drawWave = () => {
    if (!canvasRef.current || !analyserRef.current) return
    const canvas = canvasRef.current
    const ctx = canvas.getContext("2d")!
    const analyser = analyserRef.current

    const bufferLength = analyser.fftSize
    const dataArray = new Uint8Array(bufferLength)

    const render = () => {
      analyser.getByteTimeDomainData(dataArray)
      ctx.fillStyle = "#111827"
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.lineWidth = 2
      ctx.strokeStyle = "#34d399"
      ctx.beginPath()
      const sliceWidth = (canvas.width * 1.0) / bufferLength
      let x = 0
      for (let i = 0; i < bufferLength; i++) {
        const v = dataArray[i] / 128.0
        const y = (v * canvas.height) / 2
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
        x += sliceWidth
      }
      ctx.lineTo(canvas.width, canvas.height / 2)
      ctx.stroke()
      rafRef.current = requestAnimationFrame(render)
    }
    rafRef.current = requestAnimationFrame(render)
  }

  const startRecording = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    chunksRef.current = []
    startTimeRef.current = Date.now()

    const mediaRecorder = new MediaRecorder(stream, { mimeType: "audio/webm" })
    mediaRecorderRef.current = mediaRecorder

    // visualizer
    audioCtxRef.current = new AudioContext()
    analyserRef.current = audioCtxRef.current.createAnalyser()
    analyserRef.current.fftSize = 2048
    sourceRef.current = audioCtxRef.current.createMediaStreamSource(stream)
    sourceRef.current.connect(analyserRef.current)
    drawWave()

    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data)
    }
    mediaRecorder.onstop = async () => {
      const blob = new Blob(chunksRef.current, { type: "audio/webm" })
      const durationMs = Date.now() - startTimeRef.current
      const id = `${Date.now()}`
      await idbSet("heartbeats", id, blob)
      const meta: RecordingMeta = { id, createdAt: Date.now(), durationMs, note }
      await idbSet("heartbeats", `${id}-meta`, meta)
      setRecordings((r) => [meta, ...r])
      setNote("")

      // cleanup audio
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      audioCtxRef.current?.close()
      sourceRef.current?.disconnect()
      analyserRef.current?.disconnect()
    }

    mediaRecorder.start()
    setIsRecording(true)
  }

  const stopRecording = () => {
    mediaRecorderRef.current?.stop()
    mediaRecorderRef.current?.stream.getTracks().forEach((t) => t.stop())
    setIsRecording(false)
  }

  const playRecording = async (id: string) => {
    const blob = (await idbGet("heartbeats", id)) as Blob
    if (!blob) return
    const url = URL.createObjectURL(blob)
    const audio = new Audio(url)
    audio.play()
  }

  const deleteRecording = async (id: string) => {
    await idbDelete("heartbeats", id)
    await idbDelete("heartbeats", `${id}-meta`)
    setRecordings((r) => r.filter((x) => x.id !== id))
  }

  // Doctors embeddings manager (stores profile text locally; backend can compute vectors later)
  const [doctors, setDoctors] = useState<DoctorProfile[]>([])
  const [docName, setDocName] = useState("")
  const [docText, setDocText] = useState("")

  useEffect(() => {
    ;(async () => {
      const rows = await idbList("doctors")
      setDoctors(rows.map((r) => r.value as DoctorProfile).sort((a, b) => b.createdAt - a.createdAt))
    })()
  }, [])

  const saveDoctor = async () => {
    if (!docName.trim() || !docText.trim()) return
    const id = `${Date.now()}`
    const doctor: DoctorProfile = { id, name: docName.trim(), profileText: docText.trim(), createdAt: Date.now() }
    await idbSet("doctors", id, doctor)
    setDoctors((d) => [doctor, ...d])
    setDocName("")
    setDocText("")
  }

  const deleteDoctor = async (id: string) => {
    await idbDelete("doctors", id)
    setDoctors((d) => d.filter((x) => x.id !== id))
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2"><Stethoscope className="h-6 w-6 text-green-400"/> AI Stethoscope</h1>
          <p className="text-gray-400">Record heart sounds, manage doctor profiles, and keep references.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="bg-gray-800/60 border-gray-700">
          <CardHeader>
            <CardTitle>Heartbeat Recorder</CardTitle>
            <CardDescription>Use your microphone to capture heartbeats. Saved locally for future reference.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2">
              {!isRecording ? (
                <Button className="bg-green-600 hover:bg-green-700" onClick={startRecording}><Mic className="h-4 w-4 mr-1"/>Start</Button>
              ) : (
                <Button variant="destructive" onClick={stopRecording}><Square className="h-4 w-4 mr-1"/>Stop</Button>
              )}
              <Input placeholder="Add a note (e.g., resting, after exercise)" value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
            <div className="rounded-md border border-gray-700 bg-black/40 p-2">
              <canvas ref={canvasRef} width={800} height={200} className="w-full" />
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-medium">Saved Recordings</h3>
              <div className="space-y-2">
                {recordings.length === 0 ? (
                  <p className="text-sm text-gray-400">No recordings yet.</p>
                ) : (
                  recordings.map((r) => (
                    <div key={r.id} className="flex items-center justify-between p-2 rounded border border-gray-700">
                      <div className="text-sm text-gray-300">
                        <div className="font-medium">{new Date(r.createdAt).toLocaleString()}</div>
                        <div className="text-xs text-gray-400">{Math.round(r.durationMs / 1000)}s {r.note ? `• ${r.note}` : ""}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button size="sm" variant="outline" onClick={() => playRecording(r.id)}><Play className="h-3 w-3 mr-1"/>Play</Button>
                        <Button size="sm" variant="outline" className="text-red-500" onClick={() => deleteRecording(r.id)}><Trash2 className="h-3 w-3 mr-1"/>Delete</Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gray-800/60 border-gray-700">
          <CardHeader>
            <CardTitle>Doctor Embeddings</CardTitle>
            <CardDescription>Save doctor profiles locally. Backend can compute embeddings later.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <Input placeholder="Doctor name" value={docName} onChange={(e) => setDocName(e.target.value)} />
            </div>
            <Textarea placeholder="Doctor specialty, bio, clinics, expertise..." value={docText} onChange={(e) => setDocText(e.target.value)} />
            <div className="flex gap-2">
              <Button onClick={saveDoctor} className="bg-green-600 hover:bg-green-700"><Save className="h-4 w-4 mr-1"/>Save Profile</Button>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-medium">Saved Doctors</h3>
              {doctors.length === 0 ? (
                <p className="text-sm text-gray-400">No doctors saved yet.</p>
              ) : (
                <div className="space-y-2">
                  {doctors.map((d) => (
                    <div key={d.id} className="p-2 border border-gray-700 rounded flex items-start justify-between">
                      <div>
                        <div className="font-medium text-gray-200">{d.name}</div>
                        <div className="text-xs text-gray-400">{new Date(d.createdAt).toLocaleString()}</div>
                        <div className="text-sm text-gray-300 mt-1 line-clamp-3">{d.profileText}</div>
                      </div>
                      <Button size="sm" variant="outline" className="text-red-500" onClick={() => deleteDoctor(d.id)}><Trash2 className="h-3 w-3 mr-1"/>Delete</Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-gray-800/60 border-gray-700">
        <CardHeader>
          <CardTitle>Upload Health Report</CardTitle>
          <CardDescription>Attach a PDF report for AI summarization and quick reference.</CardDescription>
        </CardHeader>
        <CardContent>
          <ReportUploader />
        </CardContent>
      </Card>
    </div>
  )
}

function ReportUploader() {
  const [file, setFile] = useState<File | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [summary, setSummary] = useState<string>("")

  const onUpload = async () => {
    if (!file) return
    setIsLoading(true)
    try {
      const fd = new FormData()
      fd.append("file", file)
      const res = await fetch("/api/summarize", { method: "POST", body: fd })
      const json = await res.json()
      if (!res.ok) throw new Error(json?.error || "Upload failed")
      setSummary(json.summary)
    } catch (e: any) {
      setSummary(`Error: ${e.message}`)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-2 items-center">
        <Input type="file" accept="application/pdf" onChange={(e) => setFile(e.target.files?.[0] || null)} />
        <Button disabled={!file || isLoading} onClick={onUpload} className="bg-green-600 hover:bg-green-700">
          <UploadCloud className="h-4 w-4 mr-1" /> {isLoading ? "Processing..." : "Upload & Summarize"}
        </Button>
      </div>
      {summary && (
        <div className="p-3 rounded border border-gray-700 bg-gray-800/40 text-sm whitespace-pre-wrap">{summary}</div>
      )}
    </div>
  )
}
