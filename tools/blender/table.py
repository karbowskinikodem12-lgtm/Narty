# Spis twardych części: nazwa → (układ, funkcja, róg dolny, róg górny, krok, trójkąty, region, lod, wygładzanie)
from hard import *
LO,HI=(-.15,1.52,-.21),(.15,1.80,.13)
def mir(f,e): return lambda P:f(P*np.array([e,1,1]))
T={}
T['helmet.shell']=('raw:head',helm,LO,HI,.0017,3600,'helmet',.22,2)
T['race.shell']=('raw:head',lambda P:helm(P,True),LO,HI,.0020,2200,'helmet',.28,1)
T['helmet.pads']=('raw:head',pads,LO,HI,.0024,1200,'pad',.25,1)
T['helmet.strap']=('raw:head',strap(.0030),LO,HI,.0018,1100,'strap',.28,1)
T['goggles.lens']=('raw:head',lens,(-.125,1.57,-.19),(.125,1.71,-.02),.0021,900,'lens',.35,1)
T['goggles.frame']=('raw:head',frame,(-.135,1.57,-.19),(.135,1.71,-.01),.0018,1900,'frame',.22,1)
for e,s in((-1,'L'),(1,'R')):
    f,pd,cf,bn=glove(e);b='hand'+s
    T['glove.hand'+s]=(b,f,(-.10,-.08,-.17),(.10,.09,.05),.0022,2600,'glove',.18,1)
    T['glove.pad'+s]=(b,pd,(-.10,-.08,-.12),(.10,.09,-.02),.0016,560,'gloveAcc',.25,1)
    T['glove.cuff'+s]=(b,cf,(-.085,-.085,-.02),(.085,.085,.12),.0022,1000,'glove',.25,1)
    T['glove.band'+s]=(b,bn,(-.08,-.08,-.02),(.08,.08,.03),.0018,420,'gloveAcc',.3,1)
    k='ski'+s;q='shin'+s
    T['boot.shell'+s]=(k,mir(bshell,e),(-.075,.05,-.19),(.075,.25,.165),.0019,1900,'boot',.16,1)
    T['boot.sole'+s]=(k,bsole,(-.06,.03,-.19),(.06,.08,.17),.0018,1000,'sole',.25,1)
    T['boot.buckle'+s]=(k,mir(buck,e),(-.075,.08,-.145),(.075,.18,-.01),.0013,1700,'bootAcc',.12,0)
    T['boot.cuff'+s]=(q,mir(cuffb,e),(-.085,-.44,-.095),(.085,-.15,.105),.0021,1500,'boot',.16,1)
    T['boot.strap'+s]=(q,mir(cbuck,e),(-.09,-.37,-.10),(.09,-.12,.11),.0016,1700,'bootAcc',.14,1)
    T['ski.bind'+s]=(k,bindg,(-.055,.012,-.27),(.055,.125,.275),.0017,3000,'binding',.16,1)
    T['pole.grip'+s]=('pole'+s,grip,(-.035,-.09,-.04),(.035,.10,.06),.0019,900,'grip',.3,1)
