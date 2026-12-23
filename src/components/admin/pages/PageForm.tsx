'use client';

import { changePageStatus, deletePage, savePage } from '@/app/admin/(panel)/pages/actions';
import { ContentForm } from '@/components/admin/content/ContentForm';
import { NameSlugFields, SeoFields } from '@/components/admin/content/fields';
import type { PublishPanelProps } from '@/components/admin/content/PublishPanel';
import { CountedInput } from '@/components/admin/CountedInput';
import { FormSection } from '@/components/admin/FormSection';
import { RichTextField } from '@/components/admin/RichTextField';
import { getDictionary } from '@/i18n';
import { fieldId } from '@/lib/admin/field-ids';
import type { PageFormValues } from '@/lib/admin/page-form';

const FIELD_ORDER = ['title', 'slug', 'summary', 'body', 'seo.title', 'seo.description'] as const;

export type PageFormProps = {
  id: string | null;
  version: number | null;
  isPublished: boolean;
  initial: PageFormValues;
  publish?: Pick<PublishPanelProps, 'id' | 'version' | 'status' | 'updatedAt' | 'isDeletable'>;
};

/** Create or edit a page shown at /<address>. */
export function PageForm({ id, version, isPublished, initial, publish }: PageFormProps) {
  const t = getDictionary('en').admin;
  const l = t.pages;
  const f = l.fields;
  const labels: Record<string, string> = {
    title: f.title,
    slug: f.slug,
    summary: f.summary,
    body: f.body,
    'seo.title': t.seo.title,
    'seo.description': t.seo.description,
  };

  return (
    <ContentForm
      formId="page-form"
      id={id}
      version={version}
      initial={initial}
      action={savePage}
      copy={l}
      fieldOrder={FIELD_ORDER}
      labelFor={(path) => labels[path]}
      publish={
        publish
          ? { ...publish, statusAction: changePageStatus, deleteAction: deletePage }
          : undefined
      }
    >
      {({ values, err, markEdited }) => (
        <>
          <FormSection title={l.sections.basics.title} description={l.sections.basics.description}>
            <NameSlugFields
              namePath="title"
              nameLabel={f.title}
              nameMaxLength={120}
              slugLabel={f.slug}
              slugHint={f.slugHint}
              defaultName={values.title}
              defaultSlug={values.slug}
              pathPrefix="/"
              isPublished={isPublished}
              nameError={err('title')}
              slugError={err('slug')}
              onEdit={markEdited}
            />
          </FormSection>

          <FormSection
            title={l.sections.content.title}
            description={l.sections.content.description}
          >
            <CountedInput
              id={fieldId('summary')}
              name="summary"
              label={f.summary}
              hint={f.summaryHint}
              error={err('summary')}
              defaultValue={values.summary}
              maxLength={300}
              isOptional
              isMultiline
              onEdit={markEdited}
            />
            <RichTextField
              id={fieldId('body')}
              name="body"
              label={f.body}
              defaultValue={values.body}
              maxLength={20000}
              error={err('body')}
              onChange={markEdited}
            />
          </FormSection>

          <FormSection title={l.sections.seo.title} description={l.sections.seo.description}>
            <SeoFields
              title={values.seoTitle}
              description={values.seoDescription}
              err={err}
              onEdit={markEdited}
            />
          </FormSection>
        </>
      )}
    </ContentForm>
  );
}
