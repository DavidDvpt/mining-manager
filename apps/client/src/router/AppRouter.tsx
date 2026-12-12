import { Navigate, Route, Routes } from 'react-router-dom';

import MiningPage from '@/pages/miningPage/MiningPage';
import MiningSessionCurrent from '@/pages/miningPage/MiningSessionCurrent';
import MiningSessionCreateModal from '@/pages/miningPage/createSession';
import MiningSessionsList from '@/pages/miningPage/sessionsList';
import HomePage from '@/pages/homePage/HomePage';
import MainLayout from '@/layouts/mainLayout/MainLayout';
import SignInPage from '@/pages/signinPage/SignInPage';
import { GuestOnly } from '@/router/guards/GuestOnly';
import { RequireAuth } from '@/router/guards/RequireAuth';
import itemRoutes from '@/router/itemRoutes';
import { useGetApiV1MaterialTypes } from '@/api/generated/miningManagerAPI';
import { toSlug } from '@/shared/utils/string';
import { RefinageRoute } from '@/modules/refinage';

/** Render the public and authenticated business routes. */
export function AppRouter(): import('react').JSX.Element {
  const { data: materialTypes = [] } = useGetApiV1MaterialTypes();
  const parsed = materialTypes?.map(({ name }): string => toSlug(name)) ?? [];
  return (
    <Routes>
      <Route element={<GuestOnly />}>
        <Route path="/signin" element={<SignInPage />} />
      </Route>
      <Route element={<RequireAuth />}>
        <Route element={<MainLayout />}>
          <Route path="/" element={<HomePage />} />

          {itemRoutes(parsed)}

          <Route path="/mining" element={<MiningPage />}>
            <Route index element={<Navigate to="sessions" replace />} />
            <Route path="sessions" element={<MiningSessionsList />} />
            <Route
              path="create"
              element={
                <>
                  <MiningSessionsList />
                  <MiningSessionCreateModal />
                </>
              }
            />
            <Route path=":sessionId">
              <Route path="current" element={<MiningSessionCurrent />}>
                <Route path=":id/refinage" element={<RefinageRoute />} />
              </Route>
              <Route path="close" element={<MiningSessionCurrent close />} />
            </Route>
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default AppRouter;
