# Twarde części stroju jako pola odległości. H[nazwa]=(kość|'raw:kość', f, lo, hi, krok, trójkąty, region, lod, wygładzanie)
import numpy as np;from sdf import *
def smin(*a,k=.006):
    r=a[0]
    for b in a[1:]: r=su(r,b,k)
    return r
from functools import reduce
ab=np.abs;mx=lambda *a:reduce(np.maximum,a);mn=lambda *a:reduce(np.minimum,a)
def prof(x,xs,ys): # gładki profil przez punkty
    from scipy.interpolate import PchipInterpolator
    return PchipInterpolator(xs,ys,extrapolate=False)(np.clip(x,xs[0],xs[-1]))
def groove(d,l,w=.0012,dp=.0014): return d+dp*np.exp(-(l/w)**2) # rowek na powierzchni d wzdłuż linii l=0
def step_(d,l,h=.002,w=.0017): return d-h*sstep(-w,w,l)           # warstwa grubsza tam, gdzie l>0

# ================= BUT (układ narty: spód y=0, przód −z)
ZS=[-.172,-.155,-.125,-.085,-.040,.010,.060,.100,.128,.140]
def last(P,g=0.0): # kopyto: przekrój jak superelipsa, płaski spód
    x,y,z=P[...,0],P[...,1],P[...,2];w=prof(z,ZS,[.018,.0355,.0470,.0505,.0470,.0425,.0405,.0385,.030,.016]);h=prof(z,ZS,[.088,.104,.117,.131,.152,.192,.224,.226,.222,.215]);cx=0
    yb=.058;c=(h+yb)/2;a=(h-yb)/2;v=(y-c)/a;u=(x-cx)/w;n=2.5+.9*sstep(.02,-.9,v) # dół kanciasty, góra okrągła
    r=(ab(u)**n+ab(v)**n+1e-9)**(1/n);d=(r-1)*np.minimum(w,a)*.93;return mx(d,-.166-z,z-.1365)-g
def bshell(P):
    x,y,z=P[...,0],P[...,1],P[...,2];d=last(P,-.0015);d=smin(d,mx(last(P,-.001),z-.137),k=.004)
    # wysoka ścianka: panel boczny, zakładka na podbiciu, żebra na czubku i pięcie
    side=y-(.088+.030*sstep(-.15,.02,z)+.018*sstep(.02,.1,z));d=step_(d,-side,.0024)
    lap=(x+.010+.10*(z+.10)*.15);d=step_(d,mn(lap,y-.108),.0026)             # zakładka skorupy
    for z0 in(-.150,-.141,-.132): d=groove(d,mx(ab(z-z0),.100-y),.0016,.0016)     # żebra czubka
    d=groove(d,mx(ab(y-.082-.02*sstep(-.1,.1,z)),ab(z-.045)-.06),.0016,.0018)
    for e in(-1,1): d=np.where(1,d,d);d=ss(d,cap(P,(e*.050,.090,.085),(e*.046,.100,.125),.0045),.003) # wnęka pięty
    inn=mx(last(P,-.0055),.10-y);d=mx(d,-mx(inn,-(z+.045)))                       # otwór cholewki
    d=mx(d,y-(.150+.075*sstep(-.02,.055,z)))
    lug=mn(box(P,(0,.0755,-.160),(.0335,.0115,.0165),.004),box(P,(0,.0765,.1360),(.0335,.0125,.0165),.004));return smin(d,lug,k=.005)-.0003
def bsole(P):
    x,y,z=P[...,0],P[...,1],P[...,2];w=prof(z,[-.177,-.170,-.14,-.085,0,.08,.135,.1525],[.020,.030,.0345,.0395,.0345,.0345,.0345,.026])
    d=mx(ab(x)-w,ab(y-.0535)-.0115,-.1755-z,z-.1515);d=mx(d,-box(P,(0,.040,-.005),(.05,.0075,.052),.004))   # łuk podeszwy
    for z0 in (-.150,-.122,-.094,.078,.106,.132): d=mx(d,-box(P,(0,.0405,z0),(.05,.0045,.0040),.001))
    return d-.0008
def lever(P,c,e,L,w,a,yaw=0): # dźwignia klamry: łukowata płytka z zagiętym końcem, zębatka i oczko
    R=rot('z',a)@rot('x',yaw);q=(P-np.array(c))@R;x,y,z=q[...,0],q[...,1],q[...,2];bow=.0035*(1-(y/L)**2)
    s=mx(ab(x-bow)-.0016,ab(y)-L,ab(z)-w*(1-.25*sstep(-L,L,-y)));s=mx(s,-mx(ab(z)-w*.35,ab(y-L*.15)-L*.45))
    s=mn(s,cap(q,(0,-L,-w*.8),(0,-L,w*.8),.0026),cap(q,(.0016,L*.96,-w*.9),(.0016,L*.96,w*.9),.0021));return s-.0004
def strapb(d,l,w,t=.0024,teeth=None):
    s=mx(d-.0022-t/2,-(d+.0045),ab(l)-w)
    if teeth is not None: s=s+.0008*np.sin(teeth*900)*(ab(l)<w*.65)
    return s-.0003
def buck(P):
    x,y,z=P[...,0],P[...,1],P[...,2];d=last(P,.0024);s=9
    for z0,y0,tl,hh in((-.112,.108,.30,.0052),(-.050,.136,.42,.0056)):
        l=(z-z0)+tl*(y-y0);s=mn(s,mx(strapb(d,l,hh,teeth=x),.101-y,x-.036))
        yy=.104+.030*sstep(-.12,-.03,z0);xx=.0475+.000*z0;s=mn(s,lever(P,(xx,yy+.002,z0-.008),1,.0175,.0072,.34,.10),box(P,(xx-.004,yy-.010,z0-.008),(.0035,.006,.0085),.002))
        s=mn(s,mx(box(P,(-.0445,yy-.002,z0+.0),(.005,.0065,.0085),.003),-mx(d-.0005)))
    return s
# ----------------- cholewka w układzie goleni: kostka y=−.392
def cy(P): return P[...,1]+.392
CZ=.006
def leg_(P,g=0):
    y=cy(P);x=P[...,0];z=P[...,2]-CZ+.03*(y-.05)*0;fr=prof(y,[-.03,.02,.08,.15,.22],[.049,.053,.0575,.064,.068]);bk=prof(y,[-.03,.02,.08,.15,.22],[.060,.058,.0570,.061,.068]);rz=np.where(z<0,fr,bk)*1.10;rx=prof(y,[-.03,.02,.08,.15,.22],[.0545,.0545,.0545,.0585,.0620]);n=2.35
    r=(ab(x/rx)**n+ab(z/rz)**n+1e-9)**(1/n);return (r-1)*.057-g
def cuffb(P):
    y=cy(P);x,z=P[...,0],P[...,2]-CZ;a=np.arctan2(ab(x),-z);d=leg_(P) # a=0 przód, π tył
    top=.176+.028*sstep(1.2,2.9,a)-.030*np.exp(-(a/.45)**2);bot=.000+.030*np.exp(-(a/.75)**2)-.030*sstep(1.5,2.6,a)
    d=step_(d,mn(x+.008,-z),.0027)                                       # zakładka z przodu
    d=step_(d,mx(y-(.060+.045*sstep(.6,2.2,a)),-1)*-1,.0022)            # grubszy dolny panel
    d=groove(d,mx(ab(a-2.0)*.055,mx(.075-y,y-.160)),.0022,.0022)
    sp=mx(ab(x)-.017-.03*(y-.05)*.3,.03-y,y-.145,-z);d=step_(d,-sp,.0030,.0012)  # kręgosłup z tyłu
    s=mx(d,-(leg_(P)+.0066+.0030*sstep(1.9,2.8,a)),y-top,bot-y)-.0006
    for e in(-1,1): s=smin(s,cap(P,(e*.050,-.392+.022,CZ+.006),(e*.0585,-.392+.022,CZ+.006),.0115),k=.003);s=mx(s,-mx(ab(np.hypot(y-.022,z-.006)-.0055)-.0011,.0590-ab(x)));s=mn(s,cap(P,(e*.05,-.392+.022,CZ+.006),(e*.0595,-.392+.022,CZ+.006),.0042))
    return s
def cbuck(P): # klamry cholewki, rzep i kołnierz botka wewnętrznego
    y=cy(P);x,z=P[...,0],P[...,2]-CZ;a=np.arctan2(ab(x),-z);d=leg_(P,.0042);s=9
    for q,t in((.062,.10),(.112,.06)):
        l=y-q-t*z;s=mn(s,mx(strapb(d,l,.0054,teeth=x),z-.022,x-.045));s=mn(s,lever(P,(.0605,q-.392-.004,-.024),1,.0185,.0070,.0,.0)if 0 else mx(ab(d-.0052-.0025*np.cos((a-.9)*3))-.0017,ab(l)-.0072,ab(a-1.00)-.36,-x)-.0005)
        s=mn(s,mx(ab(d-.003)-.0034,ab(l)-.0088,ab(a-1.52)-.10,-x)-.0006,mx(ab(d-.0025)-.003,ab(l)-.0080,ab(a-1.15)-.14,x)-.0006)
    l=y-.158-.05*z;rz=mx(d-.0031,-(d+.0060),ab(l)-.0205)-.0008;rz=mn(rz,mx(d-.0056,-(d+.004),ab(l)-.0190,ab(a-.55)-.42,-x)-.0006);s=mn(s,rz)
    top=.214+.016*sstep(1.0,2.9,a)+.022*np.exp(-(a/.38)**2);b=leg_(P,-.0060)+.0012*ab(np.sin(y*190));s=mn(s,mx(ab(b+.0060)-.0062,y-top,.140-y)-.0016);tg=su(leg_(P,-.0062),cap(P,(0,-.392+.030,-.030),(0,-.392+.004,-.072),.034,.030),.02);tg=tg+.0010*ab(np.sin((y-.5*z)*170));s=mn(s,mx(tg,y-.150,-.012-y))
    return s
# ================= WIĄZANIE
def bindg(P):
    x,y,z=P[...,0],P[...,1],P[...,2];X=np.stack([ab(x),y,z],-1)
    # przód: podstawa, obudowa ze skosem, skrzydełka, ślizg
    s=mn(box(P,(0,.0225,-.200),(.0315,.0055,.060),.003),box(P,(0,.0300,-.122),(.0315,.0085,.020),.003));h=box(P,(0,.049,-.2215),(.0235,.0215,.0285),.007);h=mx(h,(y-.0715)*.9+(-z-.215)*.55);h=ss(h,box(P,(0,.0715,-.226),(.010,.004,.014),.002),.002);h=h
    s=smin(s,h,k=.004);s=mn(s,smin(cap(X,(.006,.0665,-.197),(.033,.0665,-.1765),.0062,.0052),cap(X,(.033,.0715,-.1765),(.033,.056,-.1765),.0062),k=.004),cap(P,(0,.045,-.2515),(0,.058,-.2495),.0085))
    # szyna i hamulec
    s=mn(s,mx(box(P,(0,.0215,.0),(.0165,.0045,.175),.0015),-box(P,(0,.0265,-.01),(.006,.003,.085),.001)))
    s=mn(s,box(P,(0,.031,.088),(.0285,.0070,.024),.003));br=mn(cap(X,(.0335,.034,.090),(.0400,.040,.145),.0034),cap(X,(.0400,.040,.145),(.0455,.0535,.212),.0034));s=mn(s,br,smin(cap(X,(.0455,.052,.205),(.0455,.0545,.235),.0062,.0050),cap(X,(.0455,.0545,.235),(.0455,.0505,.243),.005),k=.004))
    # tył: tor, słupek, dźwignia, szczęka
    s=mn(s,box(P,(0,.0235,.205),(.0290,.0065,.066),.003));g=box(P,(0,.053,.196),(.0235,.0250,.0235),.007);g=ss(g,box(P,(0,.060,.1710),(.016,.0065,.004),.002),.002)
    jaw=mx(box(P,(0,.0735,.1660),(.0295,.0060,.0120),.003),-cap(P,(0,.0735,.139),(0,.080,.139),.0185));lv=smin(cap(P,(0,.074,.208),(0,.099,.243),.0125,.0100),cap(P,(0,.099,.243),(0,.1005,.2555),.0100,.0085),k=.006);lv=ss(lv,cap(P,(0,.113,.246),(0,.1115,.262),.0065),.003)
    s=mn(smin(s,g,k=.004),jaw,smin(lv,g,k=.005));s=mn(s,cap(P,(0,.045,.216),(0,.045,.2275),.0095))
    return s-.0003

# ================= KASK (układ modelu, głowa)
C=np.array([0,1.652,-.043]);HC=np.array([0,1.652,-.038])
def shell(P,g=0,race=False):
    r=np.array([.1165,.128,.142])+g
    if race: r=r+np.array([-.002,.002,.006])
    q=P-HC;n=2.16 if not race else 2.06;u=ab(q/r);k=(u[...,0]**n+u[...,1]**n+u[...,2]**n+1e-9)**(1/n);return (k-1)*.124
def under(P,front=1.697,side=1.592):
    z=P[...,2];return front+(side-front)*sstep(-.115,-.04,z)+.012*sstep(.03,.11,z)
def vent(P,x0,z0,x1,z1,w,sq=.0): # podłużny otwór widziany z góry
    a=np.array([x0,z0]);b=np.array([x1,z1]);q=np.stack([P[...,0],P[...,2]],-1);d=b-a;t=np.clip(((q-a)@d)/(d@d),0,1);return L(q-a-t[...,None]*d)-w*(1-.35*t)
def helm(P,race=False):
    x,y,z=P[...,0],P[...,1],P[...,2];d=shell(P,0,race);inn=shell(P,-.0175 if not race else -.017);cut=(under(P,1.693)-y)*.92
    if race:
        d=step_(d,mn(.030+.10*(z+.04)*.4-ab(x),y-1.70),.0022,.0016);d=groove(d,mx(ab(y-1.650-.18*(z+.04)),ab(z)-.10),.0018,.0016)
        s=mx(d,-inn,cut)
        for x0 in(-.030,.030): s=ss(s,mx(vent(P,x0,-.135,x0*1.2,-.112,.0070),1.70-y),.0042)
        return s-.001
    # dwie warstwy: środkowy panel i boczne łupiny, krawędź z rantem
    pan=mn(.047-.05*sstep(.0,.12,z)*.3-ab(x),y-(1.716-.030*sstep(.02,.10,z)));d=step_(d,pan,.0034,.0014);d=groove(d,pan,.0011,.0012)
    d=step_(d,(.0085-(y-under(P,1.693))),.0026,.0012)                       # rant przy dolnej krawędzi
    swp=y-(1.668+.20*(z+.02));d=groove(d,mx(ab(swp),z*-1-.055,z-.085),.0020,.0020)
    s=mx(d,-inn,cut)
    for e in(-1,1):
        s=ss(s,mx(vent(P,e*.026,-.118,e*.029,-.078,.0066),1.70-y),.0042);s=ss(s,mx(vent(P,e*.027,-.040,e*.027,.006,.0066),1.70-y),.0042);s=ss(s,mx(vent(P,e*.026,.040,e*.021,.074,.0060),1.70-y),.0042)
        s=ss(s,mx(vent(P,e*.066,-.088,e*.074,-.045,.0060),1.705-y),.0042);s=ss(s,mx(vent(P,e*.073,-.010,e*.071,.035,.0060),1.705-y),.0042)
    fd=sstep(-.125,-.080,z);lip=mx(ab(shell(P,.0070)+.006*fd)-.0024,1.6935-y,y-1.7065+.012*fd,z+.078)-.0014                   # mały daszek nad goglami
    s=smin(s,lip,k=.006);tab=mx(ab(shell(P,.0060))-.0030,np.hypot(mx(ab(x)-.010,x*0),mx(ab(y-1.658)-.016,x*0))-.007,-z+.02)-.0014;return smin(s,tab,k=.003)-.0006
def pads(P):
    x,y,z=P[...,0],P[...,1],P[...,2];s=9
    for e in(-1,1):
        q=P*[e,1,1];a=su(ell(q,(.100,1.617,-.026),(.021,.050,.046)),ell(q,(.093,1.573,-.043),(.0155,.033,.030)),.02);l=np.hypot((y-1.612)*.85,z+.028)-.026;a=groove(a,l,.0022,.0026);a=groove(a,l+.012,.0016,.0012);s=np.minimum(s,a)
    for a_,b_ in(((.095,1.560,-.055),(.060,1.5345,-.100)),((.060,1.5345,-.100),(.0,1.5265,-.112)),((-.0,1.5265,-.112),(-.060,1.5345,-.100)),((-.060,1.5345,-.100),(-.095,1.560,-.055))): s=smin(s,cap(P,a_,b_,.0042),k=.003) if 0 else s
    nk=mx(mx(ell(P,HC,(.1135,.1275,.1385)),-ell(P,HC,(.099,.112,.124))),mx(ab(y-1.590)-.0155,-z+.0));nk=nk+.0011*ab(np.sin(np.arctan2(x,z)*16));s=su(s,nk,.012);dial=mx(np.hypot(x,(y-1.590))-.0150+.0009*np.sin(np.arctan2(x,y-1.590)*18),ab(z-.1035)-.0085);return mn(s,dial)
def strap(off):
    def f(P):
        x,y,z=P[...,0],P[...,1],P[...,2];d=shell(P,off);y0=1.640+.02*sstep(-.08,.06,z);v=y-y0;t=ab(d-.0024)-.0021;s=mx(t,ab(v)-.0185,-z-.082);s=s+.0008*np.exp(-((ab(v)-.0155)/.0011)**2);a=np.arctan2(ab(x),z)
        sl=mx(ab(d-.0042)-.0030,ab(v)-.0215,ab(a-.80)-.060);sl=mx(sl,-mx(ab(ab(a-.80)-.028)-.013,ab(v)-.0165,-(d-.0040)));return mn(s,sl)-.0006
    return f
# ================= GOGLE
def polar(P): return np.arctan2(P[...,0],-(P[...,2]-C[2])),P[...,1]
def gog(P,dr,h,w=1.02,notch=True,n=3.4):
    a,y=polar(P);v=y-1.642;rad=np.hypot(P[...,0]*.98,(P[...,2]-C[2])*.90);R=.104-.9*v**2;u=ab(a/w);hh=ab(v/h);r=(u**n+hh**n+1e-9)**(1/n);o=(r-1)*h*.9
    if notch: nz=np.hypot(a*.104/1.15,(v+h+.010)/1.35)-.0205;o=-su(-o,nz,.010) if 1 else o
    return rad-R-dr,o
def lens(P): r,o=gog(P,.0135,.0405,.985);return mx(ab(r+.0045)-.0045,o)-.0010  # szyba sferyczna, prawie bez ramki
def frame(P):
    r,o=gog(P,0,.0480,1.085);r2,o2=gog(P,0,.0385,.955);d=mx(ab(r-.0020)-.0085,o,-o2);d=groove(d,r-.0045,.0014,.0022) # korpus
    f=mx(ab(r+.0085)-.0065,o+.004,-(o2+.004));d=mn(d,f) # pianka przy twarzy
    a,y=polar(P);out=mx(ab(r-.004)-.0040,ab(ab(a)-1.13)-.085,ab(y-1.643)-.0205);d=smin(d,mx(out,-mx(ab(ab(a)-1.165)-.022,ab(y-1.643)-.0150)),k=.003)
    for v0 in(-.018,0,.018): d=mx(d,-mx(ab(y-(1.642+.0435))-.0035,ab(a-v0*18)-.10,-(r-.0005)))if 0 else d
    return d-.0012
# ================= RĘKAWICA
def glove(e):
    X=lambda p:(p[0]*e,p[1],p[2])
    def f(P):
        s=box(P,X((.010,.0,-.052)),(.0195,.0435,.043),.018)
        for y,l in((.0325,1),(.0108,1.06),(-.0108,1.02),(-.0325,.9)):
            k=[(.021,y,-.088),(.005,y,-.129*l),(-.040,y,-.124*l),(-.053,y,-.088),(-.036,y,-.066)];d=9
            for i,(a,b,r0,r1) in enumerate(zip(k,k[1:],(.0162,.0156,.0150,.0140),(.0156,.0150,.0140,.012))): d=su(d,cap(P,X(a),X(b),r0*.93,r1*.93),.005)
            for i in(1,2): # przeszycia przy stawach
                d=d+.0016*np.exp(-((L(P-np.array(X(k[i])))-.0135)/.0016)**2)
            s=su(s,d,.0030)
        t=su(su(cap(P,X((-.004,.026,-.022)),X((-.034,.052,-.052)),.0190,.0172),cap(P,X((-.034,.052,-.052)),X((-.058,.050,-.088)),.0172,.0155),.007),cap(P,X((-.058,.05,-.088)),X((-.050,.046,-.112)),.0155,.013),.007);s=su(s,t,.006)
        s=su(s,cap(P,X((.004,0,-.02)),(0,0,.02),.0365,.0365),.018);x=P[...,0]*e;s=groove(s,mx(ab(x+.002-.0*P[...,2]),P[...,2]+.02),.0014,.0016);return s+.0009*np.sin(P[...,2]*330)*sstep(.03,.02,ab(P[...,2]+.008))
    def pad(P): # segmentowy ochraniacz kostek i gumka na grzbiecie
        s=9
        for y in(.0325,.0108,-.0108,-.0325): s=mn(s,box(P,X((.0335-.0012*(y/.03)**2,y,-.0790)),(.0052,.0092,.0150),.0042))
        s=mn(s,box(P,X((.0300,0,-.0455)),(.0032,.0300,.0120),.0028));return s
    def cuff(P):
        x,y,z=P[...,0],P[...,1],P[...,2];t=np.clip((z+.012)/.125,0,1);r=np.hypot(x,y*.93);R_=.0450+.0205*t+.0030*np.sin(np.pi*t);a=np.arctan2(y,x*e);d=r-R_;d=d+.0010*np.sin(z*210+.6*np.sin(a*3))*sstep(.02,.05,z)*sstep(.098,.085,z);d=groove(d,z-.030,.0013,.0020);d=groove(d,z-.0985,.0015,.0024);d=groove(d,mx(ab(ab(a)-.95)*.05,.030-z),.0012,.0014);s=mx(d,-(r-R_+.0055),ab(z-.05)-.062)-.0012
        q=mx(ab(r-R_-.0030)-.0030,ab(z-.0885)-.0048,ab(a+.2)-1.15)-.0006;return mn(s,q) # ściągacz mankietu
    def band(P):
        x,y,z=P[...,0],P[...,1],P[...,2];r=np.hypot(x,y*.93);a=np.arctan2(y,x*e);s=mx(mx(r-.0542,.0440-r),ab(z-.006)-.0125);tab=mx(mx(r-.0562,.0500-r),ab(z-.006)-.0105,ab(a-.15)-.62);s=mn(s,mx(tab,-0*r-1));return s-.0009
    return f,pad,cuff,band
# ================= KIJEK
def grip(P):
    x,y,z=P[...,0],P[...,1],P[...,2];a=np.arctan2(x,-z);r=np.hypot(x,z*.86);R_=.0152+.0019*np.sin((y+.010)*150)*(ab(y)<.052)+.0042*sstep(.045,.070,y)+.0022*sstep(-.058,-.072,y);b=mx(r-R_,ab(y)-.075)*.85;b=b+.0006*np.sin(a*14)*(ab(y)<.05);h=su(b,ell(P,(0,.0770,-.002),(.0205,.0125,.0270)),.008);h=groove(h,y-.0735,.0012,.0016)
    lp=ab(np.hypot((y-.030)/1.0,(z-.040)/.55)-.050);lp=mx(np.hypot(y-.018,(z-.030)*1.0)*0+ab(np.sqrt(((y-.022)/.056)**2+((z-.031)/.018)**2+1e-9)-1)*.018-.0012,ab(x)-.0085)-.0004;return mn(h,mx(lp,-(z-.010)))
