import crypto from 'node:crypto';
import type {
  CareerLevel,
  CvAnalysisResponse,
  CvStageEvent,
} from '../../../shared/cvCheckerTypes.js';
import type { ParsedResume } from '../parsers/resumeParser.js';
import { runGeneralCvAnalysis } from './generalCvEngine.js';
import { runJobSpecificCvAnalysis } from './jobSpecificCvEngine.js';
import { generateCvRecommendations } from './recommendationEngine.js';

export const CV_SCORING_VERSION = 'cv-checker-v1.0';

export async function runCvCheckerPipeline(params: {
  parsed: ParsedResume;
  careerLevel: CareerLevel;
  jobDescription?: string;
  allowExternalAi?: boolean;
  onStage?: (evt: CvStageEvent) => void;
}): Promise<CvAnalysisResponse> {
  const emit = (stage: number, label: string, status: CvStageEvent['status'], progress: number, detail?: string) => {
    params.onStage?.({ stage, label, status, progress, detail });
  };

  const hasJd = Boolean(params.jobDescription && params.jobDescription.trim().length >= 30);

  emit(1, 'Uploading CV', 'done', 12, params.parsed.metrics.fileName);
  emit(2, 'Extracting document content', 'done', 26, `${params.parsed.metrics.wordCount} words read`);
  emit(3, 'Identifying CV sections', 'active', 38);

  const generalCtx = await runGeneralCvAnalysis(params.parsed, params.careerLevel);

  emit(3, 'Identifying CV sections', 'done', 46, `${generalCtx.sections.detected.length} sections found`);
  emit(4, 'Evaluating professional profile', 'done', 58, `General CV Score: ${generalCtx.result.score}/100`);

  let jobSpecificCv = null;
  if (hasJd && params.jobDescription) {
    emit(5, 'Comparing job requirements', 'active', 68);
    jobSpecificCv = runJobSpecificCvAnalysis(generalCtx, params.jobDescription, params.careerLevel);
    emit(5, 'Comparing job requirements', 'done', 76, `Job Match: ${jobSpecificCv.score}/100`);
  } else {
    emit(5, 'Comparing job requirements', 'done', 76, 'Skipped (no job description provided)');
  }

  emit(6, 'Calculating CV scores', 'done', 84, `Normalized formula applied (v${CV_SCORING_VERSION})`);
  emit(7, 'Generating recommendations', 'active', 91);

  const recOut = await generateCvRecommendations({
    ctx: generalCtx,
    generalCv: generalCtx.result,
    jobCv: jobSpecificCv,
    jdText: hasJd ? params.jobDescription || null : null,
    allowExternalAi: Boolean(params.allowExternalAi),
  });

  emit(7, 'Generating recommendations', 'done', 96, `${recOut.recommendations.length} recommendation(s)`);
  emit(8, 'Preparing analysis results', 'done', 100);

  return {
    id: crypto.randomUUID(),
    fileName: params.parsed.metrics.fileName,
    fileType: params.parsed.metrics.fileType,
    fileSizeBytes: params.parsed.metrics.fileSizeBytes,
    wordCount: params.parsed.metrics.wordCount,
    pageCount: params.parsed.metrics.pageCount,
    careerLevel: params.careerLevel,
    evaluationMode: hasJd ? 'job_specific' : 'general',
    generalCv: generalCtx.result,
    jobSpecificCv,
    recommendations: recOut.recommendations,
    analysisProvider: recOut.provider,
    analysisProviderNote: recOut.providerNote,
    scoringVersion: CV_SCORING_VERSION,
    analyzedAt: new Date().toISOString(),
    externalAiUsed: recOut.externalAiUsed,
    limitationsNote:
      'Scores estimate CV quality and job suitability using the extracted content—they are not guaranteed hiring or selection probabilities. Protected attributes (age, gender, religion, caste, race, marital status, photographs) and career gaps are never penalized.',
    extractedHyperlinksCount: generalCtx.contact.hyperlinks.length,
  };
}
