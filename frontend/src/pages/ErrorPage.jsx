import { Link, isRouteErrorResponse, useRouteError } from 'react-router-dom';
export default function ErrorPage() {
  const error = useRouteError();
  return (
    <main className="grid min-h-screen place-content-center gap-5 p-6 text-center">
      <h1>
        {isRouteErrorResponse(error) && error.status === 404 ? 'Page not found' : 'Something went wrong'}
      </h1>
      <Link className="primary" to="/home">
        Return to the archive
      </Link>
    </main>
  );
}
