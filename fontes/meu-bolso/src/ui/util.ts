/** Baixa um arquivo gerado no app (funciona no navegador, PWA, Android e computador). */
export function download(name: string, content: string, mime = 'application/json') {
  const blob = new Blob([content], { type: mime });
  const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
  // No iPhone/Android, a folha de compartilhar permite salvar em Arquivos, Drive, WhatsApp etc.
  try {
    const file = new File([blob], name, { type: mime });
    if (nav.canShare && nav.canShare({ files: [file] }) && /iPhone|iPad|Android/i.test(navigator.userAgent)) {
      navigator.share({ files: [file], title: name }).catch(() => fallback());
      return;
    }
  } catch { /* segue para o download comum */ }
  fallback();
  function fallback() {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
}

export function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsText(file);
  });
}
