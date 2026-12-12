import { useCallback, useEffect, useState } from 'react';
import { PdfFormFieldInfo, PdfFormFieldUpdate } from '@shared/types';
import { applyPdfFormUpdates, inspectPdfFormFields } from '@/lib/pdf/pdfFormsService';

interface UsePdfFormFieldsOptions {
  pdfBytes: Uint8Array | null;
  filePath: string | null;
  title: string;
  prepareFlattenBytes?: (base: Uint8Array) => Promise<Uint8Array>;
  onDocumentUpdated?: (filePath: string | null, data: Uint8Array, fileName: string) => void;
}

export function usePdfFormFields({
  pdfBytes,
  filePath,
  title,
  prepareFlattenBytes,
  onDocumentUpdated,
}: UsePdfFormFieldsOptions) {
  const [fields, setFields] = useState<PdfFormFieldInfo[]>([]);
  const [dirtyIds, setDirtyIds] = useState<Set<string>>(new Set());
  const [isSaving, setIsSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!pdfBytes || pdfBytes.byteLength === 0) {
      setFields([]);
      setDirtyIds(new Set());
      return;
    }

    void inspectPdfFormFields(pdfBytes).then((found) => {
      if (!active) return;
      setFields(found);
      setDirtyIds(new Set());
    });

    return () => {
      active = false;
    };
  }, [pdfBytes]);

  const updateField = useCallback((id: string, patch: { value?: string; checked?: boolean }) => {
    const affectedIds: string[] = [id];
    setFields((prev) => {
      const target = prev.find((f) => f.id === id);
      if (!target) return prev;

      return prev.map((field) => {
        if (field.id === id) {
          return {
            ...field,
            value: patch.value !== undefined ? patch.value : field.value,
            checked: patch.checked !== undefined ? patch.checked : field.checked,
          };
        }
        // Uncheck sibling radios sharing the same field name when one radio is selected
        if (
          target.fieldType === 'radio' &&
          patch.checked &&
          field.fieldType === 'radio' &&
          field.name === target.name
        ) {
          affectedIds.push(field.id);
          return { ...field, checked: false };
        }
        return field;
      });
    });
    setDirtyIds((prev) => {
      const next = new Set(prev);
      for (const dirtyId of affectedIds) next.add(dirtyId);
      return next;
    });
    setSaveMsg(null);
  }, []);

  const saveForm = useCallback(
    async (flatten: boolean) => {
      if (!pdfBytes || fields.length === 0) return;
      setIsSaving(true);
      setSaveMsg(null);

      try {
        const updates: PdfFormFieldUpdate[] = fields
          .filter((f) => dirtyIds.has(f.id) || flatten)
          .map((f) => ({
            id: f.id,
            pageNumber: f.pageNumber,
            annotIndex: f.annotIndex,
            name: f.name,
            fieldType: f.fieldType,
            value: f.value,
            checked: f.checked,
          }));

        const cleanTitle = title.replace(/\.pdf$/i, '') || 'Document';
        const defaultName = flatten ? `${cleanTitle}-flattened.pdf` : `${cleanTitle}.pdf`;
        const sourceBytes =
          flatten && prepareFlattenBytes ? await prepareFlattenBytes(pdfBytes) : pdfBytes;
        const res = await applyPdfFormUpdates({
          filePath,
          sourceBytes,
          updates,
          flatten,
          defaultName,
        });

        if (res.success && res.filePath && res.data) {
          setDirtyIds(new Set());
          setSaveMsg(flatten ? 'Flattened copy opened' : 'Form saved');
          onDocumentUpdated?.(res.filePath, res.data, res.fileName || defaultName);
          setTimeout(() => setSaveMsg(null), 2200);
        } else if (!res.success) {
          setSaveMsg(res.error || 'Failed to save form');
        }
      } finally {
        setIsSaving(false);
      }
    },
    [pdfBytes, fields, dirtyIds, filePath, title, prepareFlattenBytes, onDocumentUpdated]
  );

  return {
    fields,
    isDirty: dirtyIds.size > 0,
    isSaving,
    saveMsg,
    updateField,
    saveForm,
  };
}
