import { useState } from 'react';
import { Check, Code2, Copy } from 'lucide-react';
import { ANDROID_BLUEPRINTS, ANDROID_BLUEPRINT_STEPS } from '../data/androidBlueprints';

export function AndroidSourceView() {
  const [selectedPath, setSelectedPath] = useState(ANDROID_BLUEPRINTS[0].path);
  const [copied, setCopied] = useState(false);

  const activeFile =
    ANDROID_BLUEPRINTS.find((f) => f.path === selectedPath) ?? ANDROID_BLUEPRINTS[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Native Android Project Files</h1>
        <p className="text-sm text-[#596054] dark:text-[#9CA594] mt-1 max-w-3xl">
          The genuine Kotlin, Jetpack Compose, Material 3, Room, DataStore, Hilt, Navigation Compose,
          and WorkManager starter project is saved under <span className="font-mono text-xs">android/</span>.
          Open that directory directly in Android Studio to sync Gradle and run on an emulator or phone.
        </p>
      </div>

      {/* Beginner-friendly 5-step guide */}
      <section className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {ANDROID_BLUEPRINT_STEPS.map((item) => (
          <article
            key={item.step}
            className="p-4 rounded-2xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] space-y-1.5"
          >
            <h2 className="text-xs font-bold text-[#4E7725] dark:text-[#93C552]">{item.step}</h2>
            <p className="text-xs text-[#596054] dark:text-[#9CA594] leading-relaxed">
              {item.description}
            </p>
          </article>
        ))}
      </section>

      {/* Interactive File Browser + Code Viewer */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <nav
          aria-label="Android source files"
          className="lg:col-span-4 rounded-3xl bg-white dark:bg-[#1C2119] border border-[#E8ECE3] dark:border-[#2B3227] p-3 space-y-1"
        >
          {ANDROID_BLUEPRINTS.map((file) => {
            const active = file.path === activeFile.path;
            return (
              <button
                key={file.path}
                type="button"
                onClick={() => setSelectedPath(file.path)}
                className={`w-full text-left px-3.5 py-3 rounded-xl transition-colors ${
                  active
                    ? 'bg-[#EDF5E3] dark:bg-[#233018] text-[#4E7725] dark:text-[#B7E187]'
                    : 'hover:bg-[#F6F7F2] dark:hover:bg-[#232920]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold truncate">{file.title}</span>
                  <span className="text-[11px] text-[#787E73] dark:text-[#9CA594] shrink-0">
                    {file.layer}
                  </span>
                </div>
                <p className="text-[11px] text-[#787E73] dark:text-[#9CA594] truncate mt-0.5 font-mono">
                  {file.path}
                </p>
              </button>
            );
          })}
        </nav>

        <section className="lg:col-span-8 rounded-3xl overflow-hidden bg-[#141A12] border border-[#2B3227] text-[#E8ECE3]">
          <div className="px-5 py-4 border-b border-[#2B3227] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-2">
                <Code2 className="w-4 h-4 text-[#93C552] shrink-0" aria-hidden="true" />
                <p className="text-xs font-mono text-[#B7E187] truncate">{activeFile.path}</p>
              </div>
              <p className="text-xs text-[#9CA594]">{activeFile.summary}</p>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[38px] px-3.5 rounded-lg bg-[#6F9E3C] hover:bg-[#5E8930] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
              {copied ? 'Copied' : 'Copy snippet'}
            </button>
          </div>
          <pre className="p-5 text-xs leading-relaxed font-mono overflow-x-auto max-h-[520px]">
            <code>{activeFile.code}</code>
          </pre>
        </section>
      </div>
    </div>
  );
}
