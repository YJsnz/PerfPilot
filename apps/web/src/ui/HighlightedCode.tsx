import { useMemo } from 'react'
import hljs from 'highlight.js/lib/core'
import python from 'highlight.js/lib/languages/python'
import javascript from 'highlight.js/lib/languages/javascript'
import typescript from 'highlight.js/lib/languages/typescript'
import jsonLanguage from 'highlight.js/lib/languages/json'
import markdownLanguage from 'highlight.js/lib/languages/markdown'
import xml from 'highlight.js/lib/languages/xml'
import cssLanguage from 'highlight.js/lib/languages/css'
import bash from 'highlight.js/lib/languages/bash'
import cpp from 'highlight.js/lib/languages/cpp'
import yaml from 'highlight.js/lib/languages/yaml'
import toml from 'highlight.js/lib/languages/ini'

hljs.registerLanguage('python', python)
hljs.registerLanguage('javascript', javascript)
hljs.registerLanguage('jsx', javascript)
hljs.registerLanguage('typescript', typescript)
hljs.registerLanguage('tsx', typescript)
hljs.registerLanguage('json', jsonLanguage)
hljs.registerLanguage('markdown', markdownLanguage)
hljs.registerLanguage('html', xml)
hljs.registerLanguage('xml', xml)
hljs.registerLanguage('css', cssLanguage)
hljs.registerLanguage('bash', bash)
hljs.registerLanguage('cpp', cpp)
hljs.registerLanguage('c', cpp)
hljs.registerLanguage('cuda', cpp)
hljs.registerLanguage('yaml', yaml)
hljs.registerLanguage('toml', toml)

export default function HighlightedCode({ content, language }: { content: string; language: string }) {
  const html = useMemo(() => {
    const supported = hljs.getLanguage(language) ? language : 'plaintext'
    return hljs.highlight(content, { language: supported, ignoreIllegals: true }).value
  }, [content, language])

  return <code className={`hljs language-${language}`} dangerouslySetInnerHTML={{ __html: html }}/>
}
