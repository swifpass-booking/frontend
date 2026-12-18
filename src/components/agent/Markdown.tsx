import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

/** The assistant's reply. No raw HTML (react-markdown's default) and no images: a model-written image URL would be fetched on sight. */
export function Markdown({ children }: { children: string }) {
  return (
    // pre-line: a trip plan puts one day per line without blank lines between, and those breaks must stay.
    <div className="space-y-3 break-words [&_a]:text-brand-blue [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-slate-200 [&_blockquote]:pl-3 [&_code]:rounded [&_code]:bg-slate-100 [&_code]:px-1 [&_code]:text-[13px] [&_h1]:text-xl [&_h1]:font-medium [&_h2]:text-lg [&_h2]:font-medium [&_h3]:font-medium [&_li]:my-1 [&_li]:whitespace-pre-line [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:whitespace-pre-line [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-slate-100 [&_pre]:p-3 [&_td]:border [&_td]:border-slate-200 [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-slate-200 [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_ul]:list-disc [&_ul]:pl-5">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        disallowedElements={['img']}
        components={{
          a: ({ node: _, ...props }) => <a {...props} target="_blank" rel="noreferrer" />,
          table: ({ node: _, ...props }) => <div className="overflow-x-auto"><table className="border-collapse text-sm" {...props} /></div>,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
