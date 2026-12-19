import BuyTransactionRoute from '@/pages/itemPage/BuyTransactionRoute';
import { SellStockMovement } from '@/modules/stockMovement/SellStockMovement';
import ToolEditRoute from '@/pages/itemPage/ToolEditRoute';
import { RefinageRoute } from '@/modules/refinage';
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
          <Route index element={<SellStockMovement />} />
          <Route
            path="item-choice"
            element={<SellStockMovement isChoosing />}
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
