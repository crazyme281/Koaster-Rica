import { IonApp, IonRouterOutlet, setupIonicReact } from '@ionic/react'
import { IonReactRouter } from '@ionic/react-router'
import { Route, Redirect } from 'react-router-dom'
import Home from './pages/Home'; import Issues from './pages/Issues'
import { About, Guidelines } from './pages/Info'; import Submit from './pages/Submit'
import Login from './pages/Login'; import Dashboard from './pages/Dashboard'
import { ResetPassword, Profile } from './pages/Account'; import Admin from './pages/Admin'
import ManuscriptDetail from './pages/ManuscriptDetail'
import { AuthProvider } from './lib/auth'; import Guard from './components/Guard'
setupIonicReact({ mode: 'md' })
export default function App() {
  return (<IonApp><AuthProvider><IonReactRouter><IonRouterOutlet>
    <Route exact path="/" component={Home}/><Route exact path="/issues" component={Issues}/>
    <Route exact path="/about" component={About}/><Route exact path="/guidelines" component={Guidelines}/>
    <Route exact path="/login" render={() => <Login/>}/><Route exact path="/register" render={() => <Login initial="up"/>}/>
    <Route exact path="/reset-password" component={ResetPassword}/>
    <Route exact path="/submit" render={() => <Guard><Submit/></Guard>}/>
    <Route exact path="/dashboard" render={() => <Guard><Dashboard/></Guard>}/>
    <Route exact path="/manuscripts/:id" render={() => <Guard><ManuscriptDetail/></Guard>}/>
    <Route exact path="/admin" render={() => <Guard roles={['admin']}><Admin/></Guard>}/>
    <Route exact path="/profile" render={() => <Guard><Profile/></Guard>}/>
    <Redirect to="/"/>
  </IonRouterOutlet></IonReactRouter></AuthProvider></IonApp>)
}