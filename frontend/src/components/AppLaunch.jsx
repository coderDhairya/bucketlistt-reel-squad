export default function AppLaunch({ instagram = false }) {
  return (
    <div role="status" className="fixed inset-0 z-50 grid place-items-center bg-white">
      <span className="sr-only">{instagram ? 'Opening Instagram' : 'Opening Bucketlistt'}</span>
      <div className="relative">
        <img aria-hidden="true" alt="" src={instagram ? '/instagram-icon.svg' : '/bucketlistt-icon.svg'}
          className="size-20 rounded-[22%] md:size-16" />
        <span aria-hidden="true" className="absolute left-1/2 top-full mt-6 hidden size-5 -translate-x-1/2 rounded-full border-2 border-neutral-200 border-t-neutral-600 motion-safe:animate-spin md:block" />
      </div>
    </div>
  )
}
