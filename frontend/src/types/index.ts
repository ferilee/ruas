export interface Subject {
  id: number;
  slug: string;
  label: string;
  display_order: number;
  max_attempts: number;
  duration_minutes: number;
  minimum_duration_minutes: number;
  explanation_mode: ExplanationMode;
  show_correct_answer_on_wrong: boolean;
  class_id?: number | null;
  assessment_type_id?: number | null;
  created_by?: string | null;
}

export type ExplanationMode = 'after_answer' | 'after_exam' | 'hidden';

export interface CurriculumClass {
  id: number;
  slug: string;
  label: string;
  academic_year: string;
  grade: number;
  program: string;
  section: string | null;
  display_order: number;
  created_by?: string | null;
}

export interface AssessmentType {
  id: number;
  slug: string;
  label: string;
  display_order: number;
  created_by?: string | null;
}

export interface CurriculumData {
  classes: CurriculumClass[];
  assessment_types: AssessmentType[];
  subjects: Subject[];
}

export interface CurriculumImportPreviewRow {
  line: number;
  topic: string;
  subject: string;
  class_name: string;
  action: 'new' | 'update' | 'skip';
}

export interface CurriculumImportSummary {
  total_rows: number;
  valid_rows: number;
  inserted: number;
  updated: number;
  skipped: number;
  errors: string[];
  preview: CurriculumImportPreviewRow[];
}

export interface AssessmentSchedule {
  id?: number;
  topic_id: number | null;
  topic_label?: string | null;
  subject_id?: number | null;
  subject_label?: string | null;
  assessment_type_label?: string | null;
  start_at: string | null;
  end_at: string | null;
  enabled: boolean;
  access_mode?: 'class' | 'individual';
  participant_ids?: number[];
  participant_labels?: string[];
  participant_count?: number;
  state: 'open' | 'upcoming' | 'ended' | 'disabled';
  is_open: boolean;
  starts_in_seconds: number;
  notes?: string | null;
  updated_at?: string;
}

export interface ScheduleOverviewOpenSchedule {
  topic_id: number;
  topic_label: string | null;
  subject_label: string | null;
  end_at: string | null;
  ends_in_seconds: number | null;
  in_progress: number;
  completed: number;
}

export type ScheduleOverviewAttentionKind =
  | 'ended_still_open'
  | 'grading_overdue'
  | 'open_no_attempts'
  | 'not_activated';

export interface ScheduleOverviewAttention {
  kind: ScheduleOverviewAttentionKind;
  topic_id: number;
  topic_label: string | null;
  start_at: string | null;
  end_at: string | null;
  attempt_count?: number;
  pending_answer_count?: number;
  oldest_completed_at?: string | null;
}

export interface ScheduleOverview {
  summary: {
    open_count: number;
    active_participants: number;
    pending_grading_attempts: number;
  };
  attention: ScheduleOverviewAttention[];
  open_schedules: ScheduleOverviewOpenSchedule[];
}

export interface ParticipantProfile {
  username: string;
  participant_code: string;
  name: string;
  gender: '' | 'male' | 'female';
  birth_date: string;
  subject_id: number | null;
  subject_label: string;
  class_label: string;
  assessment_type_label: string;
  is_demo: boolean;
  account_role?: UserRole | null;
  is_complete: boolean;
}

export interface ParticipantProfileInput {
  username?: string;
  participant_code: string;
  name: string;
  gender: 'male' | 'female';
  birth_date: string;
  subject_id: number;
  subject_label?: string;
  class_label?: string;
  assessment_type_label?: string;
}

export interface Topic {
  id: number;
  subject_id: number;
  class_id?: number | null;
  class_label?: string | null;
  slug: string;
  label: string;
  display_order: number;
  question_count: number;
  requires_token: boolean;
}

export interface QuestionOption {
  key: string;
  text: string;
}

export interface QuestionMedia {
  id: number;
  url: string | null;
  alt_text: string;
  caption: string | null;
  display_order: number;
}

export interface Question {
  id: number;
  type: 'single_choice' | 'multiple_response' | 'true_false' | 'true_false_multi' | 'short_essay';
  difficulty: 'easy' | 'medium' | 'hard';
  question_text: string;
  options: QuestionOption[];
  media: QuestionMedia[];
}

export interface AdminQuestionOption extends QuestionOption {
  is_correct: boolean;
}

export interface AdminQuestionListItem {
  id: number;
  topic_id: number;
  topic_slug: string;
  topic_label: string;
  topic_ids: number[];
  topic_labels: string[];
  type: Question['type'];
  difficulty: Question['difficulty'];
  question_text: string;
  external_id: string | null;
  archived_at: string | null;
  created_by: string | null;
  creator_display_name: string | null;
  creator_role: AdminRole | null;
}

export interface AdminQuestionPage {
  questions: AdminQuestionListItem[];
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export interface AdminQuestion extends AdminQuestionListItem {
  explanation_text: string;
  grading_guide: string | null;
  options: AdminQuestionOption[];
  media: QuestionMedia[];
}

export interface AdminTopic {
  id: number;
  subject_id: number;
  subject_label: string;
  duration_minutes?: number;
  question_count?: number;
  subject_created_by?: string | null;
  class_ids: number[];
  class_labels: string[];
  slug: string;
  label: string;
  display_order: number;
  requires_token: boolean;
  token_configured: boolean;
  token?: string;
  created_by?: string | null;
}

export interface AdminTopicInput {
  subject_id: number;
  slug: string;
  label: string;
  display_order: number;
  class_ids: number[];
}

export interface AdminQuestionInput {
  topic_id: number;
  topic_ids: number[];
  type: Question['type'];
  difficulty: Question['difficulty'];
  external_id: string | null;
  question_text: string;
  explanation_text: string;
  grading_guide: string | null;
  options: AdminQuestionOption[];
}

export interface ImportSummary {
  inserted: number;
  updated: number;
  skipped: number;
  errors: string[];
}

export type UserRole = 'admin' | 'editor' | 'participant';

export type AdminRole = 'admin' | 'editor';

export interface AdminSession {
  username: string;
  display_name: string;
  role: AdminRole;
  subject_id: number | null;
  class_id: number | null;
  class_ids?: number[];
}

export interface UserClassMapping {
  class_id: number;
  source: 'admin' | 'self';
  created_by: string | null;
  created_at: string | null;
}

export interface MyClassOption {
  id: number;
  slug: string;
  label: string;
  academic_year: string;
  student_count: number;
}

export interface MyClassesData {
  classes: MyClassOption[];
  mappings: UserClassMapping[];
}

export interface AdminUser {
  id: number;
  username: string;
  display_name: string;
  class_id: number | null;
  class_label: string | null;
  class_ids?: number[];
  class_mappings?: UserClassMapping[];
  subject_id: number | null;
  role: UserRole;
  active: boolean;
  is_demo: boolean;
  must_change_password: boolean;
  created_at: string;
  updated_at: string;
  created_by?: string | null;
}

export interface AdminUserInput {
  username: string;
  password?: string;
  display_name: string;
  class_id: number | null;
  class_ids?: number[];
  subject_id: number | null;
  role: UserRole;
  active: boolean;
  is_demo: boolean;
}

export type TeacherAccessRequestStatus = 'pending' | 'approved' | 'rejected';

export interface TeacherAccessRequest {
  id: number;
  username: string;
  display_name: string;
  contact: string | null;
  requested_class: string | null;
  requested_subject: string | null;
  status: TeacherAccessRequestStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
  created_at: string;
  updated_at: string;
}

export type FeedbackKind = 'suggestion' | 'testimonial';
export type FeedbackStatus = 'pending' | 'approved' | 'rejected';

export interface FeedbackEntry {
  id: number;
  kind: FeedbackKind;
  message: string;
  display_name: string;
  role_label: string;
  username: string | null;
  consent_public: boolean | number;
  status: FeedbackStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface PublicTestimonial {
  id: number;
  message: string;
  display_name: string;
  role_label: string;
}

export interface UserImportSummary {
  inserted: number;
  updated: number;
  skipped: number;
  errors: string[];
}

export interface StatementResult {
  key: string;
  judged_true: boolean;
  correct: boolean | null;
}

export interface CheckResult {
  correct: boolean;
  correct_keys: string[];
  explanation: string | null;
  explanation_mode: ExplanationMode;
  correct_answer_hidden?: boolean;
  score_fraction?: number;
  statement_results?: StatementResult[];
  pending_grading?: boolean;
}

export interface ExamReviewItem {
  question_id: number;
  question_number: number;
  question_text: string;
  explanation: string;
  type?: Question['type'];
  is_correct: boolean;
  score_fraction?: number | null;
  answer_text?: string | null;
  pending_grading?: boolean;
  statement_total?: number | null;
  statements_correct?: number | null;
  elapsed_seconds: number;
  media: QuestionMedia[];
}

export interface ExamReviewResponse {
  mode: ExplanationMode;
  grading_pending_count?: number;
  items: ExamReviewItem[];
}

export interface ExamAttempt {
  id: number;
  participant_id: number;
  subject_id: number;
  topic_id: number;
  status: 'in_progress' | 'completed' | 'abandoned';
  total_questions: number;
  answered_questions: number;
  correct_count: number;
  incorrect_count: number;
  total_time_seconds: number;
  accuracy: number;
  violation_count: number;
  integrity_penalty: number;
  final_score: number;
  started_at: string;
  deadline_at: string | null;
  minimum_duration_minutes: number;
  completed_at: string | null;
  question_order?: number[] | null;
  option_order?: Record<string, string[]> | null;
  doubtful_question_ids?: number[] | null;
  grading_pending_count?: number;
}

export interface ExamAttemptAvailability {
  max_attempts: number;
  attempts_used: number;
  remaining_attempts: number | null;
  can_start: boolean;
  has_active_attempt: boolean;
}

export interface ExamAnswerRecord {
  id: number;
  attempt_id: number;
  question_id: number;
  selected_keys: string[];
  answer_text?: string | null;
  is_correct: boolean;
  score_fraction?: number | null;
  elapsed_seconds: number;
  answered_at: string;
}

export interface AttemptQuestion {
  question: Question | null;
  question_number: number;
  total_questions: number;
  selected_keys: string[];
  answer_text?: string | null;
  elapsed_seconds: number;
  answered: boolean;
  is_doubtful: boolean;
}

export type ReportStatus = 'all' | 'in_progress' | 'completed' | 'abandoned';
export type ReportScorePolicy = 'best' | 'latest' | 'average';

export interface AdminReportFilters {
  status: ReportStatus;
  score_policy: ReportScorePolicy;
  subject_id?: number;
  topic_id?: number;
  class_id?: number;
  assessment_type_id?: number;
  from?: string;
  to?: string;
  search?: string;
}

export interface AdminReportSummary {
  total_attempts: number;
  completed_attempts: number;
  in_progress_attempts: number;
  abandoned_attempts: number;
  average_score: number;
  average_accuracy: number;
  average_time_seconds: number;
  total_violations: number;
}

export interface AdminReportClassStatistic {
  class_id: number | null;
  class_label: string;
  participant_count: number;
  total_attempts: number;
  completed_attempts: number;
  average_score: number;
  average_accuracy: number;
  average_time_seconds: number;
  total_violations: number;
}

export interface AdminReportRow {
  attempt_id: number;
  participant_id: number;
  participant_code: string;
  participant_name: string;
  username: string;
  subject_id: number;
  subject_label: string;
  class_id: number | null;
  class_label: string | null;
  assessment_type_id: number | null;
  assessment_type_label: string | null;
  topic_id: number | null;
  topic_label: string | null;
  status: 'in_progress' | 'completed' | 'abandoned';
  total_questions: number;
  answered_questions: number;
  correct_count: number;
  incorrect_count: number;
  total_time_seconds: number;
  accuracy: number;
  violation_count: number;
  integrity_penalty: number;
  final_score: number;
  started_at: string;
  completed_at: string | null;
  grading_pending_count?: number;
}

export interface AdminReportAnswer {
  id: number;
  attempt_id: number;
  question_id: number;
  question_text: string;
  selected_keys: string[];
  answer_text?: string | null;
  graded_by?: string | null;
  graded_at?: string | null;
  is_correct: boolean;
  score_fraction?: number | null;
  elapsed_seconds: number;
  answered_at: string;
}

export type AdminReportQuestionStatus = 'correct' | 'incorrect' | 'unanswered' | 'partial' | 'pending';

export interface AdminReportStatementDetail {
  key: string;
  text: string;
  key_is_true: boolean;
  judged_true: boolean | null;
  exact: boolean | null;
}

export interface AdminReportQuestionAnalysis {
  question_number: number;
  question_id: number;
  topic_label: string;
  question_text: string;
  type?: Question['type'] | null;
  selected_keys: string[];
  selected_texts: string[];
  answer_text?: string | null;
  correct_keys: string[];
  correct_texts: string[];
  status: AdminReportQuestionStatus;
  is_correct: boolean;
  score_fraction?: number | null;
  statement_details?: AdminReportStatementDetail[] | null;
  elapsed_seconds: number;
  answered_at: string | null;
}

export interface AdminReportIntegrityEvent {
  id: number;
  attempt_id: number;
  event_type: string;
  occurred_at: string;
}

export interface AdminReportDetail extends AdminReportRow {
  answers: AdminReportAnswer[];
  integrity_events: AdminReportIntegrityEvent[];
  question_analysis: AdminReportQuestionAnalysis[];
  correct_question_numbers: number[];
  partial_question_numbers: number[];
  incorrect_question_numbers: number[];
  unanswered_question_numbers: number[];
  pending_question_numbers?: number[];
}

export interface GradingQueueRow extends AdminReportRow {
  grading_pending_count: number;
}

export interface GradingEssayAnswer {
  answer_id: number;
  question_id: number;
  question_text: string;
  grading_guide: string | null;
  answer_text: string | null;
  score_fraction: number | null;
  graded_by: string | null;
  graded_at: string | null;
  elapsed_seconds: number;
  answered_at: string | null;
  pending: boolean;
}

export interface GradingDetail {
  attempt: AdminReportRow;
  answers: GradingEssayAnswer[];
  grading_pending_count: number;
}

export interface GradeEssayResult {
  graded: true;
  answer_id: number;
  score_fraction: number;
  is_correct: boolean;
  graded_by: string;
  graded_at: string;
  aggregates: {
    answered_questions: number;
    correct_count: number;
    incorrect_count: number;
    accuracy: number;
    final_score: number;
  };
  grading_pending_count: number;
}

export interface AdminReportStatementStatistic {
  key: string;
  text: string;
  key_is_true: boolean;
  judged_count: number;
  exact_count: number;
  exact_percent: number;
  judged_true_percent: number;
  difficulty_label: 'Terkuasai' | 'Cukup' | 'Perlu diulang';
}

export interface AdminReportQuestionStatistic {
  question_id: number;
  question_text: string;
  topic_label: string;
  answered_count: number;
  correct_count: number;
  correct_percent: number;
  average_time_seconds: number;
  difficulty_label: 'Terkuasai' | 'Cukup' | 'Perlu diulang';
  statement_statistics?: AdminReportStatementStatistic[] | null;
}

export type AdminReportPendingParticipantState = 'not_started' | 'in_progress';

export interface AdminReportPendingParticipant {
  participant_id: number;
  participant_name: string;
  username: string;
  class_id: number | null;
  class_label: string | null;
  state: AdminReportPendingParticipantState;
}

export interface AdminReportData {
  filters: AdminReportFilters;
  summary: AdminReportSummary;
  class_statistics: AdminReportClassStatistic[];
  question_statistics: AdminReportQuestionStatistic[];
  pending_participants: AdminReportPendingParticipant[];
  rows: AdminReportRow[];
}
