export default function AppLaunch({ instagram = false }) {
  return (
    <div role="status" className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-white">
      <span className="sr-only">{instagram ? 'Opening Instagram' : 'Opening Bucketlistt'}</span>
      <img
        aria-hidden="true"
        alt=""
        src={instagram ? '/instagram-icon.svg' : '/bucketlistt-icon.svg'}
        className="size-20 rounded-[22%] md:size-16"
      />
      <span
        aria-hidden="true"
        className="block size-5 rounded-full border-2 border-neutral-200 border-t-neutral-600 motion-safe:animate-spin"
      />
    </div>
  )
}
