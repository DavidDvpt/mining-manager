import BuyTransactionRoute from '@/pages/itemPage/BuyTransactionRoute';
import SellTransactionRoute from '@/pages/itemPage/SellTransactionRoute';
import ToolEditRoute from '@/pages/itemPage/ToolEditRoute';
import RefinageRoute from '@/pages/itemPage/RefinageRoute';
import { Route } from 'react-router-dom';
import { JSX } from 'react/jsx-runtime';

/** Declare resource action routes, including equipment selection for sale and editing. */
function itemModalRoutes(): JSX.Element {
  return (
    <>
      <Route index element={null} />

      <Route path=":id">
        <Route path="buy" element={<BuyTransactionRoute />} />
        <Route path="sell">
          <Route index element={<SellTransactionRoute />} />
          <Route
            path="item-choice"
            element={<SellTransactionRoute isChoosing />}
          />
        </Route>
        <Route path="edit">
          <Route index element={<ToolEditRoute />} />
          <Route path="item-choice" element={<ToolEditRoute isChoosing />} />
        </Route>
        <Route path="refinage" element={<RefinageRoute />} />
      </Route>
    </>
  );
}

export default itemModalRoutes;
