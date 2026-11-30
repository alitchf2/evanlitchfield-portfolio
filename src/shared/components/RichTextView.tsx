import type { ReactNode } from 'react'
import type { ListChild, RichText } from '../content/richText.ts'

type Block = RichText['content'][number]
type Paragraph = Extract<Block, { type: 'paragraph' }>
type Inline = NonNullable<Paragraph['content']>[number]

function renderInline(node: Inline, key: number): ReactNode {
  if (node.type === 'hardBreak') return <br key={key} />
  let content: ReactNode = node.text
  for (const mark of node.marks ?? []) {
    switch (mark.type) {
      case 'bold':
        content = <strong>{content}</strong>
        break
      case 'italic':
        content = <em>{content}</em>
        break
      case 'underline':
        content = <u>{content}</u>
        break
      case 'strike':
        content = <s>{content}</s>
        break
      case 'link': {
        const newTab = !mark.attrs.href.startsWith('mailto:') && {
          target: '_blank',
          rel: 'noopener noreferrer',
        }
        content = (
          <a href={mark.attrs.href} {...newTab}>
            {content}
          </a>
        )
      }
    }
  }
  return <span key={key}>{content}</span>
}

function renderBlock(node: Block | ListChild, key: number): ReactNode {
  switch (node.type) {
    case 'paragraph':
      // An empty paragraph is a deliberate blank line.
      return <p key={key}>{node.content?.length ? node.content.map(renderInline) : <br />}</p>
    case 'heading': {
      const Heading = node.attrs.level === 2 ? 'h2' : 'h3'
      return <Heading key={key}>{node.content?.map(renderInline)}</Heading>
    }
    case 'blockquote':
      return <blockquote key={key}>{node.content.map(renderBlock)}</blockquote>
    case 'bulletList':
    case 'orderedList': {
      const List = node.type === 'bulletList' ? 'ul' : 'ol'
      return (
        <List key={key}>
          {node.content.map((item, index) => (
            <li key={index}>{item.content.map(renderBlock)}</li>
          ))}
        </List>
      )
    }
  }
}

export default function RichTextView({ value }: { value: RichText }) {
  return <div className="rich-text">{value.content.map(renderBlock)}</div>
}
