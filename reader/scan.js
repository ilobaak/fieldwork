"use strict";
(() => {
  function unbase(value) {
    if (Uint8Array.fromBase64) return Uint8Array.fromBase64(value);
    const data = atob(value);
    const bytes = new Uint8Array(data.length);
    for (let i=0; i<data.length; i++) bytes[i] = data.charCodeAt(i);
    return bytes;
  }
  const home = new URL(".", document.currentScript.src);
  let reader, packed;
  const load = name => new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = new URL(name, home);
    script.onload = resolve;
    script.onerror = () => reject(new Error("The scanner could not load. Check that all the demo files are together."));
    document.head.appendChild(script);
  });
  async function decoder() {
    await Promise.all([load("zxing.js"), load("decoder.js")]);
    ZXingWASM.prepareZXingModule({overrides: {wasmBinary: unbase(window.qrModule)}});
    delete window.qrModule;
  }
  const digest = async bytes => Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    value => value.toString(16).padStart(2,"0")
  ).join("");
  const blobs = new Map();
  const assets = new Map();
  async function getFile(key) {
    const registered = window.badgeInfo[key];
    if (!registered || !Object.hasOwn(window.badgeInfo, key)) throw new Error("Unknown test photo.");
    let bytes;
    if (location.protocol === "file:") {
      await (packed ||= load("pack.js").catch(e => { packed = null; throw e; }));
      bytes = unbase(window.badgeFiles[key]);
    } else {
      const response = await fetch(new URL("../public/"+key+".png", home), {cache:"force-cache"});
      if (!response.ok) throw new Error("The photo could not be loaded. Try the download link.");
      bytes = new Uint8Array(await response.arrayBuffer());
    }
    if (!globalThis.crypto?.subtle) throw new Error("Open this page over HTTPS or from the local copy to verify the photo.");
    if (bytes.length !== registered.length || await digest(bytes) !== registered.hash) {
      throw new Error("This photo differs from the recorded file. The scan stopped.");
    }
    const blob = new Blob([bytes], {type:"image/png"});
    blobs.set(key,blob);
    return {url: URL.createObjectURL(blob), hash: registered.hash, size: bytes.length};
  }
  const get = key => {
    if (!assets.has(key)) assets.set(key, getFile(key).catch(e => {assets.delete(key);throw e;}));
    return assets.get(key);
  };
  async function scan(key) {
    const [file] = await Promise.all([get(key), reader ||= decoder().catch(e => {reader = null;throw e;})]);
    const raw = await ZXingWASM.readBarcodes(blobs.get(key), {formats: ["QRCode"]});
    const codes = raw.map(({text, position}) => {
      const email = /^EMAIL:([^\r\n]+)/m.exec(text)?.[1];
      const kind = email && text.startsWith("BEGIN:VCARD") ? "contact"
          : /^https:\/\/example\.invalid\/program(?:\/day2)?$/.test(text) ? "program" : "other";
      return {kind, value: email || text, position};
    }).sort((a,b) => a.position.topLeft.x - b.position.topLeft.x);
    return {...file, codes, contact: codes.find(x => x.kind==="contact")?.value || null,
      program: codes.find(x => x.kind==="program")?.value || null};
  }
  window.badge = {get, scan};
})();
