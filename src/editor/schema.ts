import { BlockNoteSchema, createCodeBlockSpec, createHeadingBlockSpec, defaultBlockSpecs } from '@blocknote/core'
import { createCallout, createImage, createPageLink } from './blocks'
import './toggles'

// The blocks of the editor (docs/roadmap.md). Images are Anota's own (stored on the device);
// audio, video and other files are not offered. Block names and props are stored in every
// page: a change here needs a migration of the stored pages.

const {
  audio: _audio,
  file: _file,
  image: _image,
  video: _video,
  ...textBlocks
} = defaultBlockSpecs

export const codeLanguages: Record<string, { name: string; aliases?: string[] }> = {
  text: { name: 'Plain text' },
  bash: { name: 'Bash', aliases: ['sh', 'shell'] },
  c: { name: 'C' },
  cpp: { name: 'C++' },
  csharp: { name: 'C#', aliases: ['cs'] },
  css: { name: 'CSS' },
  html: { name: 'HTML' },
  java: { name: 'Java' },
  javascript: { name: 'JavaScript', aliases: ['js'] },
  json: { name: 'JSON' },
  kotlin: { name: 'Kotlin' },
  markdown: { name: 'Markdown', aliases: ['md'] },
  python: { name: 'Python', aliases: ['py'] },
  sql: { name: 'SQL' },
  typescript: { name: 'TypeScript', aliases: ['ts'] },
}

export const schema = BlockNoteSchema.create({
  blockSpecs: {
    ...textBlocks,
    image: createImage(),
    heading: createHeadingBlockSpec({ levels: [1, 2, 3, 4], allowToggleHeadings: true }),
    codeBlock: createCodeBlockSpec({ defaultLanguage: 'text', supportedLanguages: codeLanguages }),
    callout: createCallout(),
    pageLink: createPageLink(),
  },
})

export type AnotaEditor = typeof schema.BlockNoteEditor
export type AnotaBlock = typeof schema.Block
export type AnotaPartialBlock = typeof schema.PartialBlock
