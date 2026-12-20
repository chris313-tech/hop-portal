/** Read text aloud with the phone's voice (for members who cannot read). */
export function speak(text: string): void {
  try {
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 0.9;
    synth.speak(u);
  } catch {
    /* speech not available */
  }
}
