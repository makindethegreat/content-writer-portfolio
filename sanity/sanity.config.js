import {defineConfig} from 'sanity'
import {deskTool} from 'sanity/desk'
import {visionTool} from '@sanity/vision'
import {richTablePlugin, RichTablePastePlugin} from 'sanity-plugin-rich-table'
import {schemaTypes} from './schemas'

function PortableTextPlugins(props) {
  return (
    <>
      {props.renderDefault(props)}
      <RichTablePastePlugin />
    </>
  )
}

export default defineConfig({
  name: 'vevnit-studio',
  title: 'Vevnit Content Studio',
  projectId: process.env.SANITY_STUDIO_PROJECT_ID || 'ae69pj79',
  dataset: process.env.SANITY_STUDIO_DATASET || 'production',
  plugins: [deskTool(), visionTool(), richTablePlugin({})],
  form: {
    components: {
      portableText: {
        plugins: PortableTextPlugins,
      },
    },
  },
  schema: {types: schemaTypes},
})
