"use client";
import {useEffect} from "react";
export default function Home(){
  useEffect(()=>{
    const tag=document.createElement("script");tag.type="module";tag.src="/main.js";document.head.append(tag);
  },[]);
  return (
    <main id="root" aria-label="fort.schritt">
      <div className="loader">
        <div className="brand" role="img" aria-label="fort.schritt">
          <img src="/icon.svg" width="42" height="42" alt="" />
          <svg viewBox="0 0 2052 498" aria-hidden="true"><use href="/wordmark.svg#wordmark"/></svg>
        </div>
      </div>
    </main>
  );
}
