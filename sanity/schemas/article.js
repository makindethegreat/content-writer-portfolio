import {defineType, defineField} from 'sanity'

const linkAnnotation = {
  type: 'object',
  name: 'link',
  title: 'External link',
  fields: [{name: 'href', type: 'url', title: 'URL', validation: rule => rule.required()}]
}
const internalLinkAnnotation = {
  type: 'object',
  name: 'internalArticleLink',
  title: 'Link to Vevnit article',
  fields: [{name: 'article', type: 'reference', title: 'Article', to: [{type: 'article'}], validation: rule => rule.required()}]
}
const textBlock = {
  type: 'block',
  styles: [
    {title: 'Normal', value: 'normal'},
    {title: 'Heading 2', value: 'h2'},
    {title: 'Heading 3', value: 'h3'},
    {title: 'Heading 4', value: 'h4'},
    {title: 'Quote', value: 'blockquote'}
  ],
  marks: {decorators: [{title: 'Bold', value: 'strong'}, {title: 'Italic', value: 'em'}, {title: 'Inline code', value: 'code'}], annotations: [linkAnnotation, internalLinkAnnotation]},
  lists: [{title: 'Bullet', value: 'bullet'}, {title: 'Numbered', value: 'number'}]
}

export default defineType({
  name: 'article', title: 'Article', type: 'document',
  groups: [
    {name: 'content', title: 'Content', default: true},
    {name: 'seo', title: 'SEO & Publishing'},
    {name: 'review', title: 'Editorial checklist'}
  ],
  fields: [
    defineField({name:'title',type:'string',group:'content',validation:r=>r.required().min(10)}),
    defineField({name:'slug',type:'slug',group:'content',options:{source:'title',maxLength:96},validation:r=>r.required()}),
    defineField({name:'excerpt',type:'text',group:'content',rows:3,validation:r=>r.max(240)}),
    defineField({name:'coverImage',type:'image',group:'content',options:{hotspot:true},fields:[{name:'alt',type:'string',title:'Alternative text',validation:r=>r.required()}]}),
    defineField({name:'featuredImageUrl',type:'string',title:'Legacy featured image URL',group:'content'}),
    defineField({name:'markdownBody',type:'text',title:'Markdown body (legacy import)',group:'content',rows:20,description:'Used for migrated Markdown posts. Portable Text body takes precedence.'}),
    defineField({
      name:'category',
      title:'Editorial category',
      type:'string',
      group:'content',
      description:'Choose the primary category. This controls the category filter shown on the Vevnit blog.',
      options:{list:[
        {title:'Tools',value:'Tools'},
        {title:'Content Strategy',value:'Content Strategy'},
        {title:'Case Studies',value:'Case Studies'},
        {title:'Agencies',value:'Agencies'},
        {title:'Original Research',value:'Original Research'}
      ],layout:'dropdown'},
      validation:r=>r.required().custom(value => ['Tools','Content Strategy','Case Studies','Agencies','Original Research'].includes(value) ? true : 'Select one of the five Vevnit editorial categories.')
    }),
    defineField({name:'funnelStage',type:'string',title:'Buyer journey stage',group:'content',initialValue:'tofu',description:'Controls the sticky CTA displayed on this article.',options:{list:[{title:'TOFU — Awareness',value:'tofu'},{title:'MOFU — Consideration',value:'mofu'},{title:'BOFU — Decision',value:'bofu'}]},validation:r=>r.required()}),
    defineField({name:'tags',type:'array',group:'content',of:[{type:'string'}]}),
    defineField({name:'publishedAt',type:'datetime',group:'seo',validation:r=>r.required()}),
    defineField({name:'author',type:'string',group:'content',initialValue:'Makinde'}),
    defineField({name:'body',title:'Article body',description:'Build articles using text, images, tables, callouts, videos, social embeds and CTA blocks. For social posts, use the Social post embed block and paste a public post URL — do not paste iframe HTML.',group:'content',type:'array',of:[
      textBlock,
      {type:'image',options:{hotspot:true},fields:[{name:'alt',type:'string',title:'Alternative text',validation:r=>r.required()},{name:'caption',type:'string',title:'Caption'}]},
      {type:'object',name:'callout',title:'Callout / Note',fields:[{name:'tone',type:'string',options:{list:[{title:'Note',value:'note'},{title:'Important',value:'important'},{title:'Warning',value:'warning'}]},initialValue:'note'},{name:'title',type:'string'},{name:'text',type:'text',rows:4,validation:r=>r.required()}]},
      {
        type: 'object',
        name: 'tableBlock',
        title: 'Legacy table (existing content)',
        description: 'Older table format retained for existing articles. Use the new Table block for new content.',
        fields: [
          defineField({
            name: 'caption',
            title: 'Table caption',
            type: 'string',
            description: 'Optional short description displayed above the table.'
          }),
          defineField({
            name: 'rows',
            title: 'Table rows',
            type: 'array',
            of: [
              defineType({
                name: 'tableRow',
                title: 'Table row',
                type: 'object',
                fields: [
                  defineField({
                    name: 'cells',
                    title: 'Cells',
                    type: 'array',
                    of: [{type: 'string'}],
                    description: 'Enter each cell in column order. The first row supplies the column headings.',
                    validation: rule => rule.required().min(1)
                  })
                ],
                preview: {
                  select: {cells: 'cells'},
                  prepare: ({cells = []}) => ({
                    title: cells.filter(Boolean).join(' | ') || 'Empty row',
                    subtitle: `${cells.length} column${cells.length === 1 ? '' : 's'}`
                  })
                }
              })
            ],
            validation: rule => rule.required().min(2).custom(rows => {
              if (!Array.isArray(rows) || rows.length < 2) return 'Add a header row and at least one data row.'
              const widths = rows.map(row => Array.isArray(row?.cells) ? row.cells.length : 0)
              if (widths.some(width => width === 0)) return 'Every row must contain at least one cell.'
              if (new Set(widths).size > 1) return 'Every row must have the same number of cells.'
              return true
            })
          })
        ],
        preview: {
          select: {caption: 'caption', rows: 'rows'},
          prepare: ({caption, rows = []}) => ({
            title: caption || 'Table',
            subtitle: `${rows.length} row${rows.length === 1 ? '' : 's'}`
          })
        }
      },
      {type:'object',name:'embed',title:'Embed (YouTube / Vimeo)',fields:[{name:'url',type:'url',validation:r=>r.required()},{name:'caption',type:'string'}]},
      {type:'object',name:'socialEmbed',title:'Social post embed',description:'Paste a public post URL from X, Instagram, TikTok or LinkedIn. The post must be publicly viewable and embedding must be enabled by the platform.',fields:[
        {name:'platform',type:'string',title:'Platform',options:{list:[{title:'X',value:'x'},{title:'Instagram',value:'instagram'},{title:'TikTok',value:'tiktok'},{title:'LinkedIn',value:'linkedin'}]},validation:r=>r.required()},
        {name:'url',type:'url',title:'Post URL',validation:r=>r.required()},
        {name:'caption',type:'string',title:'Caption / context'},
        {name:'displayMode',type:'string',title:'Display',initialValue:'embed',options:{list:[{title:'Embedded post',value:'embed'},{title:'Link card',value:'link'}]}}
      ]},
      {type:'object',name:'ctaBlock',title:'Call to action',fields:[{name:'eyebrow',type:'string'},{name:'title',type:'string',validation:r=>r.required()},{name:'text',type:'text',rows:3},{name:'buttonLabel',type:'string',validation:r=>r.required()},{name:'buttonUrl',type:'url',validation:r=>r.required()}]},
      {type:'richTableBlock', name:'richTableBlock', title:'Table', description:'Insert a table or paste a table copied from Google Docs, Sheets, Excel, or a web page.'},
      {type:'object',name:'codeBlock',title:'Code block',fields:[{name:'language',type:'string'},{name:'code',type:'text',rows:12,validation:r=>r.required()}]}
    ]}),
    defineField({name:'relatedCaseStudies',type:'array',group:'content',of:[{type:'reference',to:[{type:'caseStudy'}]}]}),
    defineField({name:'relatedResearch',type:'array',group:'content',of:[{type:'reference',to:[{type:'research'}]}]}),
    defineField({name:'seoTitle',type:'string',group:'seo',validation:r=>r.max(70)}),
    defineField({name:'seoDescription',type:'text',rows:2,group:'seo',validation:r=>r.max(160)}),
    defineField({name:'canonicalUrl',type:'url',group:'seo'}),
    defineField({name:'draft',type:'boolean',group:'seo',initialValue:false}),
    defineField({name:'editorialChecklist',title:'Editorial checklist',group:'review',type:'object',fields:[
      {name:'factChecked',type:'boolean',title:'Claims, sources and facts checked'},
      {name:'linksChecked',type:'boolean',title:'Links tested'},
      {name:'imageAltChecked',type:'boolean',title:'Image alt text checked'},
      {name:'seoChecked',type:'boolean',title:'SEO title and description reviewed'},
      {name:'proofread',type:'boolean',title:'Proofread and formatted'},
      {name:'finalReview',type:'boolean',title:'Final editorial review completed'}
    ]})
  ]
})
