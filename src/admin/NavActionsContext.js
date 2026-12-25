import { createContext, useContext } from 'react';
export const NavActionsContext = createContext(null);
export const useNavActions = () => useContext(NavActionsContext);
