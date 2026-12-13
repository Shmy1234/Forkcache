'use client'
export default function ErrorPage({reset}:{reset:()=>void}){return <><h1>Replay unavailable</h1><button onClick={reset}>Try again</button></>}
