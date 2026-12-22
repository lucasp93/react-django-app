import type { ComponentProps } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import MarkdownLink from './MarkdownLink';

const COMPONENTS: ComponentProps<typeof ReactMarkdown>['components'] = {
    a: MarkdownLink,
    // Replies never need pictures: they would only let a reply load things from other sites.
    img: () => null,
    // A wide table scrolls inside the bubble instead of stretching it.
    table: ({ children }) => (
        <div className="my-2 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">{children}</table>
        </div>
    ),
    th: ({ children }) => <th className="border-b border-gray-300 px-2 py-1 font-semibold">{children}</th>,
    td: ({ children }) => <td className="border-b border-gray-200 px-2 py-1">{children}</td>,
    blockquote: ({ children }) => <blockquote className="my-1 border-l-4 border-gray-300 pl-3 text-gray-700 italic">{children}</blockquote>,
    p: ({ children }) => <p className="my-1 first:mt-0 last:mb-0">{children}</p>,
    ul: ({ children }) => <ul className="my-1 list-disc pl-5">{children}</ul>,
    ol: ({ children }) => <ol className="my-1 list-decimal pl-5">{children}</ol>,
};

/** A reply of the assistant, from Markdown. Raw HTML in it is shown as text, never run. */
function ChatMessageContent({ text }: { text: string }) {
    return (
        <div className="wrap-anywhere">
            <ReactMarkdown remarkPlugins={[remarkGfm]} components={COMPONENTS}>{text}</ReactMarkdown>
        </div>
    );
}

export default ChatMessageContent;
