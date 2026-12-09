import { useMutation } from '@tanstack/vue-query'

import { getAjax } from '@/api/ajax'
import { isFailedApiResult, shouldDisplayApiError } from '@/api/processApiResponse'
import { showErrorByCode } from '@/commons/utils/apiErrors'

export interface UploadCalendarResult {
  ImportedCount: number
}

export interface UploadCalendarParams {
  calendarId: string
  file: File
}

function parseUploadCalendarResult(result: unknown): UploadCalendarResult {
  if (!result || typeof result !== 'object') {
    throw new Error('Invalid upload calendar response')
  }

  const importedCount = Number((result as Record<string, unknown>).ImportedCount)

  return {
    ImportedCount: Number.isFinite(importedCount) ? Math.trunc(importedCount) : 0,
  }
}

export function useUploadCalendarMutation() {
  return useMutation({
    mutationFn: async (params: UploadCalendarParams) => {
      const response = await getAjax().upload({
        module: 'Calendar',
        method: 'UploadCalendar',
        file: params.file,
        parameters: {
          CalendarID: params.calendarId,
        },
      })

      if (isFailedApiResult(response.Result)) {
        if (shouldDisplayApiError(response.ErrorCode)) {
          showErrorByCode(response)
        }

        const error = new Error('Calendar upload request failed') as Error & {
          errorCode?: number
        }
        error.errorCode = response.ErrorCode
        throw error
      }

      return parseUploadCalendarResult(response.Result)
    },
  })
}
