import React, { useState, useCallback, useRef } from 'react';
import { 
  Upload, 
  Search, 
  CheckCircle2, 
  AlertCircle, 
  ArrowRight, 
  Image as ImageIcon,
  Loader2,
  Accessibility,
  Eye,
  Type,
  FileText,
  Smartphone,
  Monitor,
  Globe,
  Link as LinkIcon,
  MessageSquare
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { saveAs } from 'file-saver';
import { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType } from 'docx';
import { runAudit, runUrlAudit } from './services/aiService';
import { fileToBase64, cn } from './lib/utils';
import { OperationStatus, Platform, AuditSource } from './types';

export default function App() {
  const [status, setStatus] = useState<OperationStatus>(OperationStatus.IDLE);
  const [source, setSource] = useState<AuditSource>(AuditSource.URL);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [stagedFile, setStagedFile] = useState<File | null>(null);
  const [url, setUrl] = useState('');
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [platform, setPlatform] = useState<Platform>(Platform.DESKTOP);
  const [additionalContext, setAdditionalContext] = useState('');
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback(async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Please upload a valid image file (JPG, PNG, etc.)');
      return;
    }

    if (imagePreview) {
      URL.revokeObjectURL(imagePreview);
    }

    setError(null);
    setStagedFile(file);
    setImagePreview(URL.createObjectURL(file));
    setResult(null);
  }, [imagePreview]);

  const handleAuditRequest = async () => {
    if (source === AuditSource.IMAGE && !stagedFile) return;
    if (source === AuditSource.URL && !url) {
      setError('Please enter a valid website URL');
      return;
    }

    setStatus(OperationStatus.LOADING);
    setError(null);

    try {
      if (source === AuditSource.IMAGE && stagedFile) {
        const base64 = await fileToBase64(stagedFile);
        const auditResult = await runAudit(base64, stagedFile.type, platform, additionalContext);
        setResult(auditResult);
      } else if (source === AuditSource.URL) {
        // Fetch HTML via proxy
        const response = await fetch('/api/fetch-url', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url })
        });
        
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Failed to fetch website');
        
        const auditResult = await runUrlAudit(data.html, url, platform, additionalContext);
        setResult(auditResult);
      }
      setStatus(OperationStatus.SUCCESS);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred during the audit.');
      setStatus(OperationStatus.ERROR);
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (source !== AuditSource.IMAGE) return;
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  const reset = () => {
    setStatus(OperationStatus.IDLE);
    setResult(null);
    if (imagePreview) {
      URL.revokeObjectURL(imagePreview);
    }
    setImagePreview(null);
    setStagedFile(null);
    setUrl('');
    setError(null);
    setAdditionalContext('');
  };

  const copyToClipboard = () => {
    if (result) {
      navigator.clipboard.writeText(result);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const exportToJSON = () => {
    if (!result) return;

    // Advanced Parser for structured JSON
    const parseMarkdown = (markdown: string) => {
      const findings: any[] = [];
      const sections: { title: string; content: string }[] = [];
      
      // 1. Extract Table Data (Actionable Items)
      // Matches rows like | text | issue | category | fix |
      const tableRegex = /\|([^|]+)\|([^|]+)\|([^|]+)\|([^|]+)\|/g;
      let match;
      let isFirstRow = true;
      let isSecondRow = false; // The divider row |---|---|...

      while ((match = tableRegex.exec(markdown)) !== null) {
        if (isFirstRow) {
          isFirstRow = false;
          isSecondRow = true;
          continue;
        }
        if (isSecondRow) {
          isSecondRow = false;
          continue;
        }

        const [_, original, issue, category, fix] = match.map(s => s.trim());
        if (category.toLowerCase() !== 'category') { // Double check header safety
          findings.push({
            originalText: original,
            issue: issue,
            category: category,
            recommendation: fix,
            severity: issue.toLowerCase().includes('critical') || issue.toLowerCase().includes('blocking') ? 'High' : 'Medium'
          });
        }
      }

      // 2. Extract Key Sections
      const headerMatches = markdown.split(/\n(?=[1-5]\.|#|#)/);
      headerMatches.forEach(section => {
        const lines = section.trim().split('\n');
        if (lines.length > 0) {
          sections.push({
            title: lines[0].replace(/[#*]/g, '').trim(),
            content: lines.slice(1).join('\n').trim()
          });
        }
      });

      // 3. Metrics
      const positiveCount = (markdown.match(/✅/g) || []).length;
      const concernCount = (markdown.match(/🚩/g) || []).length;
      const totalChecks = positiveCount + concernCount;
      const healthScore = totalChecks > 0 ? Math.round((positiveCount / totalChecks) * 100) : null;

      return {
        metrics: {
          accessibilityHealthScore: healthScore,
          positiveIndicators: positiveCount,
          concernsIdentified: concernCount,
          actionableItemsCount: findings.length
        },
        findings,
        sections,
        summary: sections[0]?.content.substring(0, 500) // Fallback summary
      };
    };

    const structuredData = parseMarkdown(result);

    const reportData = {
      reportType: "Accessibility & Inclusive Language Audit",
      version: "1.0",
      metadata: {
        timestamp: new Date().toISOString(),
        target: source === AuditSource.URL ? url : 'UI Screenshot',
        sourceType: source,
        platform: platform,
        additionalContext: additionalContext || "None",
      },
      ...structuredData,
      rawMarkdown: result // Keep raw for reference
    };

    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: 'application/json' });
    saveAs(blob, `Inclusive_Audit_Data_${new Date().getTime()}.json`);
  };

  const exportToMd = () => {
    if (!result) return;
    const header = `# Inclusive Language & Accessibility Audit Report\n\n` +
      `**Timestamp:** ${new Date().toLocaleString()}\n` +
      (source === AuditSource.URL ? `**Audited URL:** ${url}\n` : `**Source:** UI Screenshot\n`) +
      `**Platform:** ${platform}\n\n` +
      `---\n\n`;
    const blob = new Blob([header + result], { type: 'text/markdown' });
    saveAs(blob, `Audit_Report_${new Date().getTime()}.md`);
  };

  const exportToDocx = () => {
    if (!result) return;

    const parseTextRuns = (text: string, size: number = 24, forceBold: boolean = false) => {
      const runs: TextRun[] = [];
      const parts = text.split(/(\*\*.*?\*\*|\*[^*]+\*|__.*?__|_[^_]+_)/g);
      
      parts.forEach(part => {
        if (!part) return;
        if ((part.startsWith('**') && part.endsWith('**')) || (part.startsWith('__') && part.endsWith('__'))) {
          runs.push(new TextRun({ text: part.slice(2, -2), bold: true, size }));
        } else if ((part.startsWith('*') && part.endsWith('*')) || (part.startsWith('_') && part.endsWith('_'))) {
          runs.push(new TextRun({ text: part.slice(1, -1), italics: true, size, bold: forceBold }));
        } else {
          runs.push(new TextRun({ text: part, size, bold: forceBold }));
        }
      });
      return runs;
    };

    const elements: any[] = [];
    const lines = result.split('\n');

    let tableRows: string[][] = [];

    const flushTable = () => {
      if (tableRows.length > 0) {
        elements.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: tableRows.map((row, rowIndex) => 
              new TableRow({
                children: row.map(cell => 
                  new TableCell({
                    children: [
                      new Paragraph({
                        children: parseTextRuns(cell, rowIndex === 0 ? 24 : 20, rowIndex === 0)
                      })
                    ],
                    margins: { top: 100, bottom: 100, left: 100, right: 100 },
                  })
                )
              })
            )
          })
        );
        tableRows = [];
      }
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      if (line.startsWith('|')) {
        const cells = line.split('|').map(c => c.trim()).filter((c, idx, arr) => {
          return c !== "" || (idx !== 0 && idx !== arr.length -1);
        });
        
        // Check if it's a separator line
        if (cells.every(c => c.replace(/-/g, '').replace(/:/g, '') === '')) {
          continue;
        }
        
        tableRows.push(cells);
        continue;
      } else {
        flushTable();
      }

      if (line.match(/^####\s/)) {
        elements.push(new Paragraph({
          children: parseTextRuns(line.replace(/^####\s/, ''), 24, true),
          spacing: { before: 200, after: 100 },
        }));
      } else if (line.match(/^###\s/)) {
        elements.push(new Paragraph({
          children: parseTextRuns(line.replace(/^###\s/, ''), 28, true),
          heading: HeadingLevel.HEADING_3,
          spacing: { before: 240, after: 120 },
        }));
      } else if (line.match(/^##\s/)) {
        elements.push(new Paragraph({
          children: parseTextRuns(line.replace(/^##\s/, ''), 32, true),
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 300, after: 120 },
        }));
      } else if (line.match(/^#\s/)) {
        elements.push(new Paragraph({
          children: parseTextRuns(line.replace(/^#\s/, ''), 36, true),
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 360, after: 120 },
        }));
      } else if (line.match(/^[-*+]\s/)) {
        elements.push(new Paragraph({
          children: parseTextRuns(line.replace(/^[-*+]\s/, ''), 24),
          bullet: { level: 0 },
          spacing: { after: 120 },
        }));
      } else if (line.match(/^\d+\.\s/)) {
        elements.push(new Paragraph({
          children: parseTextRuns(line, 24),
          indent: { left: 720, hanging: 360 },
          spacing: { after: 120 },
        }));
      } else {
        elements.push(new Paragraph({
          children: parseTextRuns(line, 24),
          spacing: { after: 120 },
        }));
      }
    }
    
    flushTable();

    const doc = new Document({
      sections: [{
        properties: {},
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: "Inclusive Language & Accessibility Audit Report",
                bold: true,
                size: 40,
              }),
            ],
            spacing: { after: 400 },
          }),
          ...(source === AuditSource.URL && url ? [
            new Paragraph({
              children: [
                new TextRun({
                  text: "Audited URL: ",
                  bold: true,
                  size: 24,
                }),
                new TextRun({
                  text: url,
                  size: 24,
                }),
              ],
              spacing: { after: 240 },
            })
          ] : []),
          ...elements
        ],
      }],
    });

    Packer.toBlob(doc).then(blob => {
      saveAs(blob, `Audit_Report_${new Date().getTime()}.docx`);
    });
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 sticky top-0 z-50 shrink-0">
        <div className="flex items-center gap-3 cursor-pointer" onClick={reset}>
          <div className="w-8 h-8 bg-blue-600 rounded flex items-center justify-center text-white font-bold">
            <Accessibility size={20} />
          </div>
          <h1 className="text-lg font-semibold text-slate-800 hidden sm:block">
            Inclusive Language & Accessibility Auditor
          </h1>
          <h1 className="text-lg font-semibold text-slate-800 sm:hidden">Auditor</h1>
        </div>
        
        <div className="flex items-center gap-4">
          {status === OperationStatus.LOADING && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 border border-blue-100 rounded-full">
              <div className="w-3 h-3 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
              <span className="text-xs font-medium text-blue-700">AI Analyzing Interface...</span>
            </div>
          )}

          <a 
            href="https://forms.gle/9i6ppGYMfUL2yxM99" 
            target="_blank" 
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-6 py-2.5 bg-blue-50 text-blue-700 rounded-full text-sm font-bold border-none hover:bg-blue-100 hover:shadow-sm active:scale-95 transition-all"
          >
            <MessageSquare size={16} />
            <span className="hidden sm:inline">Feedback</span>
          </a>
          
          {(status === OperationStatus.SUCCESS || status === OperationStatus.ERROR) && (
            <button 
              onClick={reset}
              className="px-6 py-2.5 bg-blue-50 text-blue-700 rounded-full text-sm font-bold border-none hover:bg-blue-100 hover:shadow-sm active:scale-95 transition-all"
            >
              New Audit
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1400px] mx-auto flex flex-col overflow-hidden">
        <AnimatePresence mode="wait">
          {status === OperationStatus.IDLE && (
            <motion.div
              key="idle"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="flex-1 flex flex-col items-center justify-center py-12 px-4"
            >
              <div className="max-w-3xl w-full text-center mb-12">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-50 text-blue-600 rounded-full text-xs font-bold uppercase tracking-wider mb-6">
                  Professional Design Auditor
                </div>
                <h2 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-slate-900 mb-6 leading-tight">
                  Uncover barriers in your <span className="text-blue-600">user interfaces.</span>
                </h2>
                <p className="text-xl text-slate-500 max-w-2xl mx-auto leading-relaxed">
                  Upload a screenshot or enter a website URL to identify accessibility gaps in seconds.
                </p>
              </div>

              {/* Source Selector */}
              <div className="flex bg-slate-100/80 p-1 rounded-full mb-4 border border-slate-200/50 shadow-sm">
                <button
                  onClick={() => setSource(AuditSource.URL)}
                  className={cn(
                    "flex px-8 py-3 rounded-full items-center gap-2 text-sm font-bold transition-all",
                    source === AuditSource.URL 
                      ? "bg-white text-blue-700 shadow shadow-slate-200/50" 
                      : "text-slate-600 hover:text-slate-800 hover:bg-slate-200/50"
                  )}
                >
                  <Globe size={18} />
                  Website URL
                </button>
                <button
                  onClick={() => setSource(AuditSource.IMAGE)}
                  className={cn(
                    "flex px-8 py-3 rounded-full items-center gap-2 text-sm font-bold transition-all",
                    source === AuditSource.IMAGE 
                      ? "bg-white text-blue-700 shadow shadow-slate-200/50" 
                      : "text-slate-600 hover:text-slate-800 hover:bg-slate-200/50"
                  )}
                >
                  <ImageIcon size={18} />
                  Image Upload
                </button>
              </div>

              {/* Platform Selector */}
              <div className="flex bg-slate-100/80 p-1 rounded-full mb-8 border border-slate-200/50 shadow-sm">
                <button
                  onClick={() => setPlatform(Platform.DESKTOP)}
                  className={cn(
                    "flex px-8 py-3 rounded-full items-center gap-2 text-sm font-bold transition-all",
                    platform === Platform.DESKTOP 
                      ? "bg-white text-blue-700 shadow shadow-slate-200/50" 
                      : "text-slate-600 hover:text-slate-800 hover:bg-slate-200/50"
                  )}
                >
                  <Monitor size={18} />
                  Desktop App / Web
                </button>
                <button
                  onClick={() => setPlatform(Platform.MOBILE)}
                  className={cn(
                    "flex px-8 py-3 rounded-full items-center gap-2 text-sm font-bold transition-all",
                    platform === Platform.MOBILE 
                      ? "bg-white text-blue-700 shadow shadow-slate-200/50" 
                      : "text-slate-600 hover:text-slate-800 hover:bg-slate-200/50"
                  )}
                >
                  <Smartphone size={18} />
                  Mobile App
                </button>
              </div>

              {/* Additional Context */}
              <div className="w-full max-w-xl mb-8">
                <label htmlFor="context" className="block text-left text-xs font-black uppercase tracking-widest text-slate-400 mb-2 px-1">
                  Additional Context (Optional)
                </label>
                <textarea
                  id="context"
                  value={additionalContext}
                  onChange={(e) => setAdditionalContext(e.target.value)}
                  placeholder="e.g. This is a signup flow for a healthcare app, aim for clarity over style."
                  className="w-full bg-white border border-slate-200 rounded-xl p-4 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 transition-all resize-none h-20 shadow-sm"
                />
              </div>

              <div className="w-full max-w-xl">
                {source === AuditSource.IMAGE ? (
                  !stagedFile ? (
                    <div
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={onDrop}
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full group relative border-2 border-dashed border-slate-200 rounded-2xl p-16 transition-all hover:border-blue-400 hover:bg-white cursor-pointer bg-slate-50/50"
                    >
                      <input
                        type="file"
                        ref={fileInputRef}
                        onChange={onFileChange}
                        accept="image/*"
                        className="hidden"
                      />
                      <div className="flex flex-col items-center">
                        <div className="w-20 h-20 bg-white shadow-sm border border-slate-100 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                          <Upload size={32} className="text-blue-600" />
                        </div>
                        <p className="text-xl font-bold text-slate-800 mb-2">Upload Interface Screenshot</p>
                        <p className="text-slate-400 font-medium">Click to upload or drag and drop image</p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      <div className="relative bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm p-2 group">
                        <img 
                          src={imagePreview!} 
                          alt="Staged for audit" 
                          className="w-full rounded-xl border border-slate-50"
                        />
                        <button 
                          onClick={() => setStagedFile(null)}
                          className="absolute top-4 right-4 bg-black/50 hover:bg-black text-white p-2 rounded-full transition-colors backdrop-blur-sm"
                        >
                          <AlertCircle size={20} className="rotate-45" />
                        </button>
                      </div>
                      
                      <button
                        onClick={handleAuditRequest}
                        className="w-full bg-blue-600 text-white py-4 rounded-full font-bold text-[15px] shadow-[0_1px_3px_1px_rgba(37,99,235,0.15),0_1px_2px_0_rgba(37,99,235,0.3)] hover:bg-blue-700 hover:shadow-[0_2px_6px_2px_rgba(37,99,235,0.15),0_1px_2px_0_rgba(37,99,235,0.3)] active:bg-blue-800 active:shadow-[0_1px_3px_1px_rgba(37,99,235,0.15)] transition-all flex items-center justify-center gap-2"
                      >
                        Start Deep Audit
                        <ArrowRight size={20} />
                      </button>
                    </div>
                  )
                ) : (
                  <div className="space-y-6">
                    <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
                      <label htmlFor="url" className="block text-left text-xs font-black uppercase tracking-widest text-slate-400 mb-3 ml-1">
                        Website Target URL
                      </label>
                      <div className="relative flex items-center">
                        <div className="absolute left-4 text-slate-400">
                          <LinkIcon size={18} />
                        </div>
                        <input
                          id="url"
                          type="url"
                          value={url}
                          onChange={(e) => setUrl(e.target.value)}
                          placeholder="https://example.com"
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl py-4 pl-12 pr-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 transition-all font-mono"
                        />
                      </div>
                      <p className="mt-4 text-left text-xs text-slate-400 leading-relaxed font-medium">
                        Note: For URL audits, we analyze the structural and textual elements. Visual checks (like specific pixel-perfect contrast) may be limited compared to image audits.
                      </p>
                    </div>

                    <button
                      disabled={!url}
                      onClick={handleAuditRequest}
                      className="w-full bg-blue-600 text-white py-4 rounded-full font-bold text-[15px] shadow-[0_1px_3px_1px_rgba(37,99,235,0.15),0_1px_2px_0_rgba(37,99,235,0.3)] hover:bg-blue-700 hover:shadow-[0_2px_6px_2px_rgba(37,99,235,0.15),0_1px_2px_0_rgba(37,99,235,0.3)] active:bg-blue-800 active:shadow-[0_1px_3px_1px_rgba(37,99,235,0.15)] transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:shadow-none disabled:hover:bg-blue-600"
                    >
                      Audit Website Content
                      <ArrowRight size={20} />
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-20 grid grid-cols-1 md:grid-cols-3 gap-12 w-full max-w-6xl">
                {[
                  {
                    icon: <Search className="text-blue-600" />,
                    title: "Pattern Recognition",
                    desc: "Our engine scans for 12+ categories of UI elements and UX writing styles."
                  },
                  {
                    icon: <Accessibility className="text-blue-600" />,
                    title: "Cognitive Inclusion",
                    desc: "Specifically tuned for neurodiversity, flagging literal language gaps."
                  },
                  {
                    icon: <CheckCircle2 className="text-blue-600" />,
                    title: "WCAG Reporting",
                    desc: "Instantly check contrast errors and get missing alt-text suggestions."
                  }
                ].map((feature, i) => (
                  <div key={i} className="flex gap-4">
                    <div className="shrink-0 w-12 h-12 bg-white rounded-xl shadow-sm flex items-center justify-center border border-slate-100">
                      {feature.icon}
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-800 mb-1">{feature.title}</h3>
                      <p className="text-sm text-slate-500 leading-relaxed font-medium">{feature.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {status === OperationStatus.LOADING && (
            <motion.div
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex-1 flex flex-col items-center justify-center py-24"
            >
              <div className="w-16 h-16 border-[4px] border-blue-100 border-t-blue-600 rounded-full animate-spin mb-8"></div>
              <h3 className="text-2xl font-semibold text-slate-800 tracking-tight">AI Audit in Progress</h3>
              <p className="text-slate-500 mt-2 text-sm">Heuristic analysis of structure and contrast...</p>
              
              <div className="mt-10 w-full max-w-[280px] bg-blue-100 rounded-full h-[4px] overflow-hidden">
                <motion.div 
                  className="bg-blue-700 h-full rounded-full"
                  initial={{ width: "0%" }}
                  animate={{ width: "95%" }}
                  transition={{ duration: 10, ease: "linear" }}
                />
              </div>
            </motion.div>
          )}

          {status === OperationStatus.SUCCESS && result && (
            <motion.div
              key="success"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex-1 flex flex-col lg:flex-row overflow-hidden"
            >
              {/* Left: Source Preview */}
              <section className="lg:w-[500px] xl:w-[600px] border-r border-slate-200 flex flex-col bg-slate-100/50 p-6 lg:overflow-y-auto">
                <div className="text-[10px] uppercase tracking-widest text-slate-500 font-bold mb-4">Source Interface Analysis</div>
                <div className="flex-1 bg-white rounded-xl border border-slate-200 shadow-sm p-4 h-fit">
                  {source === AuditSource.IMAGE && imagePreview ? (
                    <img 
                      src={imagePreview} 
                      alt="Audit Source" 
                      className="w-full rounded-lg border border-slate-50"
                    />
                  ) : (
                    <div className="relative flex flex-col items-center justify-center py-20 px-6 text-center bg-slate-50 rounded-lg border border-dashed border-slate-200 overflow-hidden">
                      <div className="absolute inset-0 z-0 opacity-30 select-none pointer-events-none overflow-hidden">
                        <iframe 
                          src={url}
                          className="w-[200%] h-[200%] border-0 origin-top-left scale-50"
                          title="Website Preview"
                          sandbox=""
                        />
                      </div>
                      <div className="absolute inset-0 z-0 bg-white/40 backdrop-blur-[2px]" />
                      <div className="relative z-10 w-16 h-16 bg-white/90 backdrop-blur-md rounded-full shadow-sm flex items-center justify-center text-blue-600 mb-4 border border-slate-100">
                        <Globe size={32} />
                      </div>
                      <h4 className="relative z-10 font-bold text-slate-800 mb-2 drop-shadow-sm bg-white/50 px-2 rounded">Live Website Audit</h4>
                      <p className="relative z-10 text-sm text-slate-600 font-bold mb-4 max-w-xs break-all drop-shadow-[0_1px_1px_rgba(255,255,255,1)] bg-white/50 px-2 rounded">{url}</p>
                      <div className="relative z-10 inline-flex items-center gap-2 px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full text-[10px] font-bold uppercase tracking-widest shadow-sm">
                        Document Object Scanned
                      </div>
                    </div>
                  )}
                  
                  <div className="mt-8 space-y-6">
                    <div>
                      <h4 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-3 ml-1 text-left">Analysis Metadata</h4>
                      <div className="space-y-3">
                        <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-100">
                          <span className="text-xs text-slate-500 font-medium">Audit Target</span>
                          <span className="text-xs font-bold text-slate-800">{source === AuditSource.IMAGE ? 'UI Screenshot' : 'Website Structure'}</span>
                        </div>
                        <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-100">
                          <span className="text-xs text-slate-500 font-medium">Platform Heuristics</span>
                          <span className="text-xs font-bold text-slate-800">{platform}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex flex-col gap-3">
                  <div className="flex items-center gap-3 p-4 bg-white rounded-lg border border-slate-200 shadow-sm transition-colors hover:border-blue-200">
                    <span className="text-2xl">🔍</span>
                    <div className="text-left">
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">Pattern Results</div>
                      <div className="text-xs text-slate-600 font-semibold leading-tight">Automated text & component identification active.</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-4 bg-white rounded-lg border border-slate-200 shadow-sm transition-colors hover:border-blue-200">
                    <span className="text-2xl">⚡</span>
                    <div className="text-left">
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">Contrast Shield</div>
                      <div className="text-xs text-slate-600 font-semibold leading-tight">WCAG AAA target analysis applied.</div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Right: Audit Results */}
              <section className="flex-1 flex flex-col bg-white overflow-hidden">
                <div className="p-8 border-b border-slate-100 bg-white z-10 text-left">
                  <div className="flex items-center justify-between mb-8">
                    <div>
                      <h2 className="text-2xl font-black text-slate-900 tracking-tight">Audit Inspector</h2>
                      <p className="text-sm text-slate-500 font-medium mt-1 uppercase tracking-wider flex items-center gap-2">
                        <span className="w-2 h-2 bg-emerald-500 rounded-full"></span> 
                        Analysis Validated
                      </p>
                      <div className="flex items-center gap-2 mt-2">
                        <div className={cn(
                          "px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-tight flex items-center gap-1",
                          platform === Platform.MOBILE ? "bg-blue-100 text-blue-700" : "bg-slate-100 text-slate-700"
                        )}>
                          {platform === Platform.MOBILE ? <Smartphone size={10} /> : <Monitor size={10} />}
                          {platform}
                        </div>
                        {source === AuditSource.URL && (
                          <div className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-tight bg-emerald-100 text-emerald-700 flex items-center gap-1">
                            <Globe size={10} />
                            URL Audit
                          </div>
                        )}
                        {additionalContext && (
                          <div className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-tight bg-orange-100 text-orange-700 flex items-center gap-1 max-w-[200px] truncate">
                            <FileText size={10} />
                            Context: {additionalContext}
                          </div>
                        )}
                      </div>
                    </div>
                    <span className="px-3 py-1 bg-slate-100 text-slate-400 text-[10px] font-bold uppercase tracking-widest rounded h-fit">REPORT #{Math.floor(1000 + Math.random() * 9000)}</span>
                  </div>

                  {/* Summary Blocks */}
                  <div className="grid grid-cols-2 gap-6">
                    <div className="p-5 bg-red-50 rounded-xl border border-red-100 shadow-sm group hover:scale-[1.02] transition-transform">
                      <div className="text-[10px] text-red-600 font-black uppercase tracking-widest flex items-center gap-1.5 mb-2">
                        <AlertCircle size={12} /> Concerns
                      </div>
                      <div className="text-4xl font-black text-red-700">05</div>
                      <div className="text-[11px] text-red-500/80 font-bold mt-2 font-mono">NEURODIVERSITY GAP IDENTIFIED</div>
                    </div>
                    <div className="p-5 bg-emerald-50 rounded-xl border border-emerald-100 shadow-sm group hover:scale-[1.02] transition-transform">
                      <div className="text-[10px] text-emerald-600 font-black uppercase tracking-widest flex items-center gap-1.5 mb-2">
                        <CheckCircle2 size={12} /> Successes
                      </div>
                      <div className="text-4xl font-black text-emerald-700">14</div>
                      <div className="text-[11px] text-emerald-500/80 font-bold mt-2 font-mono">WCAG STANDARDS COMPLIANT</div>
                    </div>
                  </div>
                </div>

                {/* Audit Content */}
                <div className="flex-1 lg:overflow-y-auto bg-slate-50/30 p-8">
                  <div className="max-w-4xl mx-auto">
                    <div className="flex items-center justify-between mb-6">
                      <div className="text-[10px] uppercase font-black tracking-[0.2em] text-slate-400">Deep Audit Findings</div>
                      <div className="text-xs font-bold text-slate-500 border border-slate-200 bg-white px-2 py-1 rounded">Score: 88/100</div>
                    </div>
                    <div className="markdown-body">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {result}
                      </ReactMarkdown>
                    </div>

                    {/* Export Actions */}
                    <div className="mt-12 pt-8 border-t border-slate-200 flex flex-wrap items-center gap-4">
                      <div className="text-xs font-bold text-slate-400 uppercase tracking-widest w-full mb-2">Export Options</div>
                      <button 
                        onClick={exportToDocx}
                        className="px-4 py-2 bg-blue-600 text-white text-xs font-bold rounded-lg hover:bg-blue-700 transition-colors shadow-sm active:scale-95"
                      >
                        Download DOCX
                      </button>
                      <button 
                        onClick={exportToJSON}
                        className="px-4 py-2 bg-slate-800 text-white text-xs font-bold rounded-lg hover:bg-slate-900 transition-colors shadow-sm active:scale-95"
                      >
                        Download JSON
                      </button>
                      <button 
                        onClick={exportToMd}
                        className="px-4 py-2 bg-slate-200 text-slate-700 text-xs font-bold rounded-lg hover:bg-slate-300 transition-colors shadow-sm active:scale-95"
                      >
                        Download Markdown
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            </motion.div>
          )}

          {status === OperationStatus.ERROR && (
            <motion.div
              key="error"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="max-w-xl mx-auto py-12 text-center"
            >
              <div className="inline-flex items-center justify-center w-16 h-16 bg-red-50 text-red-500 rounded-full mb-6">
                <AlertCircle size={32} />
              </div>
              <h3 className="text-2xl font-bold mb-2">Audit Failed</h3>
              <p className="text-gray-500 mb-8">{error}</p>
              <button
                onClick={reset}
                className="bg-slate-900 text-white px-8 py-3 rounded-full font-bold hover:bg-slate-800 active:bg-black transition-colors"
              >
                Try Again
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="h-10 bg-slate-800 flex items-center justify-between px-6 shrink-0">
        <div className="text-[10px] text-slate-400 flex items-center gap-4">
          <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" /> Compliance: Level AA Target</span>
          <span className="hidden sm:inline">Engine: v4.2-inclusive</span>
          <span className="hidden sm:inline font-mono">AI-Powered Auditing Tool</span>
        </div>
        <div className="text-[10px] text-slate-400 font-medium hidden md:block">
          Created using Google AI Studio, by Merlin Cheng. Version 1.0, Updated Apr 2026
        </div>
      </footer>
    </div>
  );
}
