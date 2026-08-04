import { Outlet, createRootRoute } from '@tanstack/react-router'

// SPA root: the html shell (head, stylesheet, #app, module script) lives in
// index.html, so this route only renders the application tree.
export const Route = createRootRoute({
  component: RootDocument,
})

function RootDocument() {
  return (
    <>
      <Outlet />
    </>
  )
}
