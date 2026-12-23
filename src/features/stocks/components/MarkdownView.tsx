import Link from '@mui/material/Link';
import { styled } from '@mui/material/styles';
import type { ReactNode } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkBreaks from 'remark-breaks';
import remarkGfm from 'remark-gfm';

/** 사용자가 쓴 마크다운. HTML은 글자로 보이고, 웹 주소만 링크가 되며, 외부 이미지는 불러오지 않는다. */
export function MarkdownView({ text, topHeading }: { text: string; topHeading: 3 | 4 }) {
  return (
    <Prose>
      <ReactMarkdown
        // plainContent가 글자로 바꾼 HTML의 줄바꿈을 remarkBreaks가 살린다. 순서를 바꾸지 않는다.
        remarkPlugins={[[remarkGfm, { singleTilde: false }], plainContent, remarkBreaks]}
        remarkRehypeOptions={{ footnoteLabel: '각주' }}
        urlTransform={webAddress}
        disallowedElements={['img']}
        components={components[topHeading]}
      >
        {text}
      </ReactMarkdown>
    </Prose>
  );
}

const webAddress = (url: string) => (/^https?:\/\//i.test(url) ? url : undefined);

interface MarkdownNode {
  type: string;
  value?: string;
  alt?: string | null;
  url?: string;
  children?: MarkdownNode[];
}

const blockParents = ['root', 'blockquote', 'listItem', 'footnoteDefinition'];

/** HTML은 글자로, 이미지는 "이미지: 설명" 링크로 바꾼다. 링크 안의 이미지는 글자로만 바꾼다. */
function plainContent() {
  const convert = (node: MarkdownNode, parent: MarkdownNode, inLink: boolean): MarkdownNode => {
    if (node.type === 'html') {
      const text = { type: 'text', value: node.value };
      return blockParents.includes(parent.type) ? { type: 'paragraph', children: [text] } : text;
    }
    if (node.type === 'image' || node.type === 'imageReference') {
      const text = { type: 'text', value: `이미지: ${node.alt || node.url || '설명 없음'}` };
      const type = node.type === 'image' ? 'link' : 'linkReference';
      return inLink ? text : { ...node, type, children: [text] };
    }
    visit(node, inLink || node.type === 'link' || node.type === 'linkReference');
    return node;
  };
  const visit = (node: MarkdownNode, inLink: boolean) => {
    node.children = node.children?.map((child) => convert(child, node, inLink));
  };
  return (tree: MarkdownNode) => visit(tree, false);
}

/** 글 안의 제목을 화면의 제목 단계 아래로 낮춘다. 모양은 쓴 단계를 따른다. */
const headings = (top: number) =>
  Object.fromEntries(
    [1, 2, 3, 4, 5, 6].map((level) => {
      const Tag = `h${Math.min(top + level - 1, 6)}` as 'h3' | 'h4' | 'h5' | 'h6';
      const Heading = ({ children }: { children?: ReactNode }) => (
        <Tag className={`level-${Math.min(level, 3)}`}>{children}</Tag>
      );
      return [`h${level}`, Heading];
    }),
  );

// 한 화면에 글이 여럿이라 겹칠 수 있는 id(각주)는 넘기지 않는다.
const elements: Components = {
  a: ({ href, children, node }) => {
    if (node?.properties.dataFootnoteBackref !== undefined) return null;
    if (!href) return <>{children}</>;
    return (
      <Link href={href} target="_blank" rel="noopener noreferrer">
        {children}
      </Link>
    );
  },
  li: ({ className, children }) => <li className={className}>{children}</li>,
  input: ({ checked }) => <input type="checkbox" disabled checked={checked} aria-label="완료" />,
  table: ({ children }) => (
    <ScrollX label="글 안의 표">
      <table>{children}</table>
    </ScrollX>
  ),
  pre: ({ children }) => (
    <ScrollX label="글 안의 코드">
      <pre>{children}</pre>
    </ScrollX>
  ),
};

const components = {
  3: { ...elements, ...headings(3) },
  4: { ...elements, ...headings(4) },
};

/** 넓은 내용을 그 안에서만 옆으로 넘긴다. 넘칠 때의 키보드 초점은 브라우저가 준다. */
function ScrollX({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="scroll-x" role="region" aria-label={label}>
      {children}
    </div>
  );
}

const Prose = styled('div')(({ theme: { palette, spacing } }) => ({
  maxWidth: '46em',
  lineHeight: 1.65,
  // :where()로 우선순위를 낮춰 아래의 간격이 이기게 한다.
  '& :where(h3, h4, h5, h6, p, ul, ol, blockquote, pre)': { margin: 0 },
  '& > * + *, & :is(blockquote, li, section) > * + *': { marginTop: 10 },
  '& > * + :is(h3, h4, h5, h6)': { marginTop: 18 },
  '& :is(h3, h4, h5, h6)': { fontWeight: 600 },
  '& .level-1': { fontSize: '1.15em' },
  '& .level-2': { fontSize: '1.05em' },
  '& .level-3': { fontSize: '1em', color: palette.text.secondary },
  '& ul': { paddingLeft: '1.3em' },
  '& ol': { paddingLeft: '1.6em' },
  '& li + li': { marginTop: 2 },
  '& li > :is(ul, ol)': { marginTop: 2 },
  '& .contains-task-list': { paddingLeft: 0, listStyle: 'none' },
  '& blockquote': {
    paddingLeft: 14,
    borderLeft: `2px solid ${palette.lineStrong}`,
    color: palette.text.secondary,
  },
  '& hr': { border: 0, borderTop: `1px solid ${palette.divider}`, marginBlock: spacing(2) },
  '& code': {
    padding: '1px 5px',
    borderRadius: 2,
    backgroundColor: palette.surfaceMuted,
    font: '.92em ui-monospace, Menlo, monospace',
  },
  '& .scroll-x': { overflowX: 'auto' },
  '& pre': {
    width: 'max-content',
    minWidth: '100%',
    padding: spacing(1.5),
    backgroundColor: palette.surfaceMuted,
    '& code': { padding: 0 },
  },
  // 칸을 글자 단위로 쪼개 좁히지 않고 옆으로 넘기게 한다.
  '& table': { borderCollapse: 'collapse', overflowWrap: 'normal' },
  '& :is(th, td)': { padding: '4px 14px', border: `1px solid ${palette.divider}`, textAlign: 'left' },
  '& th': { backgroundColor: palette.surfaceMuted, fontWeight: 500 },
}));
