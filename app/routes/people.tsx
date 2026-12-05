import { PersonLookup } from '../components/catalog/PersonLookup'

export default function People() {
  return (
    <main className='mx-auto max-w-3xl space-y-5 px-4 py-8'>
      <title>スタッフ・キャストから探す | animatrix</title>
      <h1 className='text-2xl font-bold'>スタッフ・キャストから探す</h1>
      <PersonLookup />
    </main>
  )
}
