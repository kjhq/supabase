import { useParams } from '@tanstack/react-router'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from 'ui'

import {
  PROJECT_UPDATES_PREVIEW_OPTIONS,
  setProjectUpdatesPreview,
  useProjectUpdatesPreview,
} from '@/state/project-updates-preview'

export const ProjectUpdatesPreviewTab = () => {
  const projectRef = useParams({
    strict: false,
    select: (params) => params?.ref,
  })
  const scenario = useProjectUpdatesPreview(projectRef)

  if (!projectRef) {
    return <p className="p-6 text-sm text-foreground-light">Open a project to preview updates.</p>
  }

  return (
    <div className="flex flex-col gap-3 p-6">
      <Select
        value={scenario}
        onValueChange={(value) => {
          const option = PROJECT_UPDATES_PREVIEW_OPTIONS.find((option) => option.value === value)
          if (option) setProjectUpdatesPreview(projectRef, option.value)
        }}
      >
        <SelectTrigger aria-label="Project updates scenario" className="w-56 max-w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {PROJECT_UPDATES_PREVIEW_OPTIONS.map(({ value, label }) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-sm text-foreground-light">
        Open Project Settings → Updates or Database → Extensions to see the selected state.
      </p>
    </div>
  )
}
