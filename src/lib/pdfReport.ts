import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { FullAnalysisRecord } from '@shared/types';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function generateAtsPdfReport(analysis: FullAnalysisRecord): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 42;
  let y = 48;

  const ensureSpace = (needed = 90) => {
    if (y + needed > doc.internal.pageSize.getHeight() - 48) {
      doc.addPage();
      y = 48;
    }
  };

  // Header Banner
  doc.setFillColor(30, 58, 138); // cohesive deep ocean blue
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('ATS Resume Evaluation Report', margin, 40);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    `Generated ${new Date(analysis.createdAt).toLocaleString()}  |  Evaluation Mode: ${
      analysis.evaluationType === 'job_specific' ? 'General + Job-Specific' : 'General ATS'
    }`,
    margin,
    62
  );

  y = 114;
  doc.setTextColor(15, 23, 42);

  // 1. Resume Information
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('1. Resume Information', margin, y);
  y += 10;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    styles: { fontSize: 9, cellPadding: 5 },
    headStyles: { fillColor: [241, 245, 249], textColor: [30, 41, 59] },
    body: [
      ['File Name', analysis.fileName, 'File Format', analysis.fileType.toUpperCase()],
      ['File Size', formatBytes(analysis.fileSizeBytes), 'Pages / Words', `${analysis.parsedMetrics.pageCount ?? 1} page(s) / ${analysis.parsedMetrics.wordCount} words`],
      ['Extraction Quality', analysis.parsedMetrics.extractionQuality.toUpperCase(), 'Suggestion Engine', analysis.aiMode.toUpperCase()],
      ...(analysis.jobTitle
        ? [['Target Job Title', analysis.jobTitle, 'Company', analysis.companyName || 'Not specified']]
        : []),
    ],
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;

  // 2. Overall Score Cards (ALWAYS SEPARATE)
  ensureSpace(110);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('2. Independent Score Summary', margin, y);
  y += 12;

  const gen = analysis.generalEvaluation;
  const jd = analysis.jobMatchEvaluation;
  const cardWidth = jd ? (pageWidth - margin * 2 - 16) / 2 : pageWidth - margin * 2;

  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(238, 242, 255);
  doc.roundedRect(margin, y, cardWidth, 68, 6, 6, 'FD');
  doc.setTextColor(67, 56, 202);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text('GENERAL ATS SCORE', margin + 14, y + 20);
  doc.setFontSize(24);
  doc.text(`${gen.score} / 100`, margin + 14, y + 48);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  doc.text(`Band: ${gen.scoreBand.label} (${gen.scoreBand.range})`, margin + 130, y + 46);

  if (jd) {
    const x2 = margin + cardWidth + 16;
    doc.setFillColor(236, 253, 245);
    doc.roundedRect(x2, y, cardWidth, 68, 6, 6, 'FD');
    doc.setTextColor(4, 120, 87);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text('JOB MATCH SCORE', x2 + 14, y + 20);
    doc.setFontSize(24);
    doc.text(`${jd.score} / 100`, x2 + 14, y + 48);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    doc.text(`Rating: ${jd.scoreBand.label}`, x2 + 128, y + 46);
  }
  y += 88;

  // 3. General Category Breakdown
  ensureSpace(140);
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('3. General ATS Category Breakdown (100 Points)', margin, y);
  y += 10;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Code', 'Category', 'Max Pts', 'Obtained', '%', 'Status']],
    body: gen.categories.map((c) => [c.code, c.name, c.maxPoints, c.obtainedPoints, `${c.percentage}%`, c.status]),
    styles: { fontSize: 8.5, cellPadding: 4 },
    headStyles: { fillColor: [37, 99, 235], textColor: 255 },
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;

  // 4. Job Match Category Breakdown (if available)
  if (jd) {
    ensureSpace(140);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(`4. Job Match Category Breakdown — ${jd.jobTitle}`, margin, y);
    y += 10;

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Code', 'Category', 'Max Pts', 'Obtained', '%', 'Status']],
      body: jd.categories.map((c) => [c.code, c.name, c.maxPoints, c.obtainedPoints, `${c.percentage}%`, c.status]),
      styles: { fontSize: 8.5, cellPadding: 4 },
      headStyles: { fillColor: [5, 150, 105], textColor: 255 },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 14;
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    const noteLines = doc.splitTextToSize(jd.normalizationNote, pageWidth - margin * 2);
    doc.text(noteLines, margin, y);
    y += noteLines.length * 10 + 14;
    doc.setTextColor(15, 23, 42);
  }

  // 5. Strong Sections ("What's Working Well")
  ensureSpace(90);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('5. What\'s Working Well', margin, y);
  y += 10;
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Strength', 'Evidence']],
    body: (gen.strengths.length > 0 ? gen.strengths : [{ title: 'Readable document', evidence: 'Successfully parsed text for evaluation.' }]).map((s) => [s.title, s.evidence]),
    styles: { fontSize: 8.5, cellPadding: 4 },
    headStyles: { fillColor: [16, 185, 129], textColor: 255 },
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;

  // 6. Areas That Need Improvement
  ensureSpace(90);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('6. Areas That Need Improvement', margin, y);
  y += 10;
  const allWeak = [...gen.weaknesses, ...(jd?.weaknesses || [])].slice(0, 12);
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Priority', 'Problem Identified', 'Recommended Improvement']],
    body: (allWeak.length > 0 ? allWeak : [{ priority: 'Low', problem: 'No major issues flagged', recommendedImprovement: 'Tailor wording carefully for each target role.' }]).map((w) => [
      w.priority,
      w.problem,
      w.recommendedImprovement,
    ]),
    styles: { fontSize: 8.2, cellPadding: 4 },
    headStyles: { fillColor: [217, 119, 6], textColor: 255 },
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;

  // 7. Keyword Analysis
  if (jd) {
    ensureSpace(100);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('7. Keyword Gap Analysis', margin, y);
    y += 10;
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Category', 'Keywords']],
      body: [
        ['Matched Keywords', jd.keywordAnalysis.matched.map((k) => k.keyword).join(', ') || 'None detected'],
        ['Partially Matched Keywords', jd.keywordAnalysis.partial.map((k) => `${k.keyword} (via ${k.matchedTerm})`).join(', ') || 'None detected'],
        ['Missing Keywords', jd.keywordAnalysis.missing.map((k) => k.keyword).join(', ') || 'None detected'],
      ],
      styles: { fontSize: 8.3, cellPadding: 5 },
      headStyles: { fillColor: [51, 65, 85], textColor: 255 },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;
  }

  // 8. Formatting & Grammar Findings
  ensureSpace(90);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('8. Formatting & Grammar Checks', margin, y);
  y += 10;
  const fgRows: string[][] = [];
  analysis.parsedMetrics.extractionWarnings.forEach((w) => fgRows.push(['Formatting', w]));
  gen.grammar.issues.slice(0, 8).forEach((g) => fgRows.push([g.type, `${g.snippet} -> ${g.suggestion}`]));
  if (fgRows.length === 0) {
    fgRows.push(['Status', 'No major formatting or grammar issues detected by automated checks.']);
  }
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Check Type', 'Observation / Suggestion']],
    body: fgRows,
    styles: { fontSize: 8.2, cellPadding: 4 },
    headStyles: { fillColor: [71, 85, 105], textColor: 255 },
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;

  // 9. Evidence-Based Improvement Suggestions
  const combinedSuggestions = jd?.suggestions?.length ? jd.suggestions : gen.suggestions;
  ensureSpace(100);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('9. Resume Improvement Suggestions (Fact-Preserving)', margin, y);
  y += 10;
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Section', 'Original Text', 'Suggested Revision', 'Reason']],
    body: combinedSuggestions.slice(0, 8).map((s) => [
      s.section,
      s.originalText.slice(0, 140),
      s.suggestedRevisedText.slice(0, 200),
      s.reasonForImprovement.slice(0, 140),
    ]),
    styles: { fontSize: 7.8, cellPadding: 4 },
    headStyles: { fillColor: [37, 99, 235], textColor: 255 },
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;

  // 10. Final Recommendations
  ensureSpace(80);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('10. Next Steps & Final Tips', margin, y);
  y += 14;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  const finalLines = doc.splitTextToSize(
    'Start with the high-priority improvements first, keep every detail honest and accurate, and adjust your resume slightly for each job you apply to. Small, clear updates go a long way toward getting noticed.',
    pageWidth - margin * 2
  );
  doc.text(finalLines, margin, y);

  const safeName = analysis.fileName.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`ATS_Report_${safeName}.pdf`);
}

export function generateAdminOverviewPdf(params: {
  analyses: FullAnalysisRecord[];
  totalUsers: number;
  avgGeneralScore: number;
  avgJobMatchScore: number | null;
  topWeaknesses: { label: string; count: number }[];
  topMissingKeywords: { keyword: string; count: number }[];
}): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 42;
  let y = 48;

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 84, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.text('Overall Admin Analysis Report', margin, 38);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Generated ${new Date().toLocaleString()}  |  ATS Resume Analyzer`, margin, 58);

  y = 110;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('1. Summary Metrics', margin, y);
  y += 10;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    styles: { fontSize: 9.5, cellPadding: 6 },
    body: [
      ['Total Analyses', String(params.analyses.length), 'Unique Users', String(params.totalUsers)],
      [
        'Avg. General Score',
        params.analyses.length > 0 ? `${params.avgGeneralScore} / 100` : '—',
        'Avg. Job Match Score',
        params.avgJobMatchScore !== null ? `${params.avgJobMatchScore} / 100` : '—',
      ],
    ],
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;

  const bands = [
    { label: 'Excellent (90–100)', count: params.analyses.filter((a) => a.generalScore >= 90).length },
    { label: 'Very Good (80–89)', count: params.analyses.filter((a) => a.generalScore >= 80 && a.generalScore < 90).length },
    { label: 'Good (70–79)', count: params.analyses.filter((a) => a.generalScore >= 70 && a.generalScore < 80).length },
    { label: 'Needs Improvement (60–69)', count: params.analyses.filter((a) => a.generalScore >= 60 && a.generalScore < 70).length },
    { label: 'Below 60', count: params.analyses.filter((a) => a.generalScore < 60).length },
  ];

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('2. General Score Distribution', margin, y);
  y += 10;
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Score Band', 'Count']],
    body: bands.map((b) => [b.label, String(b.count)]),
    styles: { fontSize: 9, cellPadding: 5 },
    headStyles: { fillColor: [37, 99, 235], textColor: 255 },
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;

  if (params.topWeaknesses.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('3. Most Common Areas to Improve', margin, y);
    y += 10;
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Category / Issue', 'Occurrences']],
      body: params.topWeaknesses.slice(0, 8).map((w) => [w.label, String(w.count)]),
      styles: { fontSize: 8.5, cellPadding: 5 },
      headStyles: { fillColor: [217, 119, 6], textColor: 255 },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;
  }

  if (params.topMissingKeywords.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('4. Most Frequently Missing Job Keywords', margin, y);
    y += 10;
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Keyword', 'Times Missing']],
      body: params.topMissingKeywords.slice(0, 10).map((k) => [k.keyword, String(k.count)]),
      styles: { fontSize: 8.5, cellPadding: 5 },
      headStyles: { fillColor: [5, 150, 105], textColor: 255 },
    });
  }

  doc.save(`Admin_Overall_Report_${new Date().toISOString().slice(0, 10)}.pdf`);
}
