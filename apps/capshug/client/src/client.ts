import type { AccountClient } from "@quintal/auth/client";
import type { Subscription, SubscriptionManagement } from "@quintal/subscriptions/contracts";
import type {
  Achievements,
  Rhythm,
  RhythmChapter,
  RhythmProfile,
  RhythmMonth,
  ChapterMilestone,
  AlarmCoverage,
  CatalogMedicines,
  CourseEnd,
  CreateMedicine,
  DoseChanges,
  DraftMedicines,
  DoseVersions,
  EditDose,
  EditRefill,
  History,
  LegacyImportPayload,
  LegacyImportReceipt,
  LegacyImportResult,
  Medicine,
  MedicineActivity,
  MedicineDrafts,
  MedicineInfo,
  Medicines,
  PauseMedicine,
  Device,
  Devices,
  RegisterDevice,
  ReminderPreferences,
  SnoozeDoses,
  Report,
  ReportPdfQuery,
  ReportQuery,
  StockMovementInput,
  TakeAsNeeded,
  TakeDoses,
  Today,
  UpdateMedicine,
  UpdateReminderPreferences,
  WidgetSnapshot,
  PersonTimeZone,
  People,
  Person,
  CreatePerson,
  UpdatePerson,
} from "@capshug/contracts";

export interface CapshugClient extends AccountClient {
  readonly newId: () => string;
  readonly timeZone: () => string;
  subscription(signal?: AbortSignal): Promise<Subscription>;
  subscriptionManagement(signal?: AbortSignal): Promise<SubscriptionManagement>;
  people(signal?: AbortSignal): Promise<People>;
  createPerson(input: CreatePerson): Promise<Person>;
  updatePerson(personId: string, input: UpdatePerson): Promise<Person>;
  deletePerson(personId: string): Promise<void>;
  listMedicines(signal?: AbortSignal): Promise<Medicines>;
  medicineInfo(medicineId: string, signal?: AbortSignal): Promise<MedicineInfo>;
  catalogMedicines(name: string, signal?: AbortSignal, region?: string): Promise<CatalogMedicines>;
  medicineActivity(medicineId: string, signal?: AbortSignal): Promise<MedicineActivity>;
  createMedicine(input: CreateMedicine): Promise<Medicine>;
  draftMedicines(input: DraftMedicines): Promise<MedicineDrafts>;
  updateMedicine(medicineId: string, input: UpdateMedicine): Promise<Medicine>;
  deleteMedicine(medicineId: string): Promise<void>;
  pauseMedicine(medicineId: string, input: PauseMedicine): Promise<Medicine>;
  resumeMedicine(medicineId: string): Promise<Medicine>;
  archiveMedicine(medicineId: string): Promise<Medicine>;
  restoreMedicine(medicineId: string): Promise<Medicine>;
  setCourseEnd(medicineId: string, input: CourseEnd): Promise<Medicine>;
  recordStock(medicineId: string, input: StockMovementInput): Promise<Medicine>;
  day(date: string, signal?: AbortSignal): Promise<Today>;
  widgetSnapshot(signal?: AbortSignal): Promise<WidgetSnapshot>;
  takeDoses(input: TakeDoses): Promise<DoseChanges>;
  skipDoses(input: DoseVersions): Promise<DoseChanges>;
  undoDoses(input: DoseVersions): Promise<DoseChanges>;
  snoozeDoses(input: SnoozeDoses): Promise<DoseChanges>;
  takeAsNeeded(medicineId: string, input: TakeAsNeeded): Promise<DoseChanges>;
  history(date: string, signal?: AbortSignal, personId?: string): Promise<History>;
  editDose(doseId: string, input: EditDose): Promise<DoseChanges>;
  deleteDoses(input: DoseVersions): Promise<DoseChanges>;
  editRefill(refillId: string, input: EditRefill): Promise<Medicine>;
  deleteRefill(refillId: string): Promise<Medicine>;
  report(query: ReportQuery, signal?: AbortSignal): Promise<Report>;
  reportPdf(query: ReportPdfQuery, signal?: AbortSignal): Promise<Uint8Array>;
  achievements(signal?: AbortSignal): Promise<Achievements>;
  rhythm(signal?: AbortSignal, personId?: string): Promise<Rhythm>;
  rhythmProfile(signal?: AbortSignal): Promise<RhythmProfile>;
  writeChapter(milestone: ChapterMilestone): Promise<RhythmChapter>;
  rhythmMonth(month: string, signal?: AbortSignal): Promise<RhythmMonth>;
  writeMonth(month: string): Promise<RhythmMonth>;
  legacyImportReceipt(signal?: AbortSignal): Promise<LegacyImportReceipt | null>;
  importLegacyData(input: LegacyImportPayload): Promise<LegacyImportResult>;
  listDevices(signal?: AbortSignal): Promise<Devices>;
  registerDevice(input: RegisterDevice): Promise<Device>;
  removeDevice(deviceId: string): Promise<void>;
  reportAlarmCoverage(deviceId: string, input: AlarmCoverage): Promise<void>;
  reminderPreferences(signal?: AbortSignal): Promise<ReminderPreferences>;
  updateReminderPreferences(input: UpdateReminderPreferences): Promise<ReminderPreferences>;
  followTimeZone(input: PersonTimeZone): Promise<PersonTimeZone>;
}
