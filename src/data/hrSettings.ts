import { createStore } from './jsonStore'

// Small HR settings kept in shared tables (jsonb records) instead of one browser's storage.

// Holidays: whether each one counts as a non-working day (default: counted).
export interface HolidaySetting {
  id: string // the holiday's calendar event id
  counted: boolean
}
const holidaySettings = createStore<HolidaySetting>('typeb-hr.holiday-settings.v1', 'holiday_settings')
export const useHolidaySettings = holidaySettings.use
export const setHolidayCounted = (id: string, counted: boolean) => holidaySettings.upsert({ id, counted })

// Forms: folders, and which folder each form is filed in.
export interface FormFolder {
  id: string
  name: string
}
export interface FormFolderItem {
  id: string // the form's id
  folder: string // folder name
}
const formFolders = createStore<FormFolder>('typeb-hr.form-folders.v2', 'form_folders')
const formFolderItems = createStore<FormFolderItem>('typeb-hr.form-folder-items.v1', 'form_folder_items')
export const useFormFolders = formFolders.use
export const useFormFolderItems = formFolderItems.use
export const addFormFolder = (name: string) => formFolders.upsert({ id: name.trim().toLowerCase(), name: name.trim() })
export const fileForm = (formId: string, folder: string) => (folder ? formFolderItems.upsert({ id: formId, folder }) : formFolderItems.remove(formId))

// Compensation: approved / rejected salary changes.
export interface CompChange {
  id: string
  personId: string
  date: string
  from: number
  to: number
  action: 'Approved' | 'Rejected'
}
const compChanges = createStore<CompChange>('typeb-hr.comp-changes.v1', 'compensation_changes')
export const useCompChanges = compChanges.use
export const logCompChange = (change: Omit<CompChange, 'id'>) => compChanges.upsert({ ...change, id: `cc${Date.now()}` })

// Letters: custom letter types added on top of the built-in ones.
export interface CustomLetterType {
  id: string
  name: string
}
const letterTypes = createStore<CustomLetterType>('typeb-hr.letter-types.v2', 'letter_types')
export const useCustomLetterTypes = letterTypes.use
export const customLetterTypesNow = letterTypes.all
export const saveCustomLetterType = (name: string) => letterTypes.upsert({ id: name.trim().toLowerCase(), name: name.trim() })
