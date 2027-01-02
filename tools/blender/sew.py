# Szwy, kieszenie, zamki i mankiety: wysokość nad tkaniną w metrach dla punktu P o normalnej N (układ modelu, przód −z)
import numpy as np;from sdf import sstep
S=np.array([.179,1.399,.031]);E=np.array([.315,1.113,0]);Wr=np.array([.401,.896,-.083])
band=lambda l,a,b,w=.0012:sstep(a-w,a+w,l)*(1-sstep(b-w,b+w,l))  # 1 między a i b
line=lambda l,w=.0013:np.exp(-(l/w)**2)
def stitch(l,t,w=.0009): return -.0007*line(l,w)*(.65+.35*np.sign(np.sin(t*1500)))
along=lambda P,a,b:((P-a)@(b-a))/((b-a)@(b-a))
def jacket_h(P,N):
    x,y,z=P.T;ax=np.abs(x);X=np.c_[ax,y,z];fr=sstep(.15,-.15,N[:,2]);bk=1-fr;t=along(X,E,Wr);ta=along(X,S,E);arm=ax>np.interp(y,[.85,1.0,1.1,1.2,1.33,1.40],[.300,.262,.226,.203,.180,.180]);tor=~arm;h=np.zeros(len(P))
    # listwa zamka z podwójnym przeszyciem i samym zamkiem
    f=fr*tor*(ax<.05);h+=f*(.0030*band(ax,-1,.0165)-.0030*line(x,.0016)+.0008*band(ax,.0030,.0062,.0006)*np.sign(np.sin(y*2200))*.6);h+=f*(stitch(ax-.0125,y)+stitch(ax-.0200,y))
    # stójka: szew, grubszy brzeg, pikowanie
    h+=-.0028*line(y-1.475,.0018)+.0022*sstep(1.476,1.480,y);top=1.518-y-.27*z;h+=.0016*band(top,.001,.008)*(y>1.48)+stitch(top-.011,x+z)*(y>1.48)
    # karczek: zakładka materiału z przodu i z tyłu
    yk=np.where(N[:,2]<0,1.372-.10*ax,1.345+.05*np.cos(ax*9));l=y-yk;c=(y<1.475);h+=c*(.0016*sstep(-.0012,.0012,l)-.0012*line(l,.0012))+c*stitch(l-.0055,x*1.0+z)
    # szew rękawa
    l=(ta-.06)*np.linalg.norm(E-S);s=(ax>.13)&(y>1.22)&(y<1.46);h+=s*(-.0022*line(l,.0016)+stitch(l+.0055,y))
    # kieszenie boczne: patka wzdłuż linii zamka
    l=y-1.0-ax*.55;u=band(ax,.064,.150,.0016);h+=fr*tor*u*(.0034*band(l,.0016,.0185)-.0026*line(l,.0014)+stitch(l-.0150,ax));pk=band(ax,.045,.168,.002)*band(y,.885,1.0+.55*.168,.002);h+=fr*tor*(.0006*pk)
    # kieszeń na piersi
    l=y-1.27+x*.3;u=band(x,.044,.126,.0015);h+=fr*tor*u*(.0026*band(l,.0014,.0130)-.0024*line(l,.0013)+stitch(l-.0100,x))
    # mankiet z rzepem
    q=arm*(y<1.2);l=(t-.875)*np.linalg.norm(Wr-E);h+=q*(.0018*sstep(-.0012,.0012,l)-.0018*line(l,.0014)+stitch(l+.005,z))
    # zaszewki na łokciu
    for k in(.02,.10,.18): h+=arm*(-.0018*line((t-k)*np.linalg.norm(Wr-E),.0016)*sstep(.1,.5,N[:,2]))
    # dół: tunel ściągacza
    l=y-.852;h+=tor*(-.0016*line(l,.0013)+.0010*band(l,-.0170,-.0015)+stitch(l-.0045,x+z));return h
def pants_h(P,N):
    x,y,z=P.T;ax=np.abs(x);fr=sstep(.15,-.15,N[:,2]);bk=1-fr;k=np.clip((.92-y)/.444,0,1);k2=np.clip((.476-y)/.306,0,1);cx=np.where(y>.476,.105+.039*k,.144+.033*k2);d=ax-cx;h=np.zeros(len(P));out=N[:,0]*np.sign(x)
    l=y-1.030;h+=.0018*sstep(-.001,.001,l)-.0015*line(l,.0013) # pas
    cz=.012*k+.033*k2;l=z-cz;h+=sstep(.5,.8,out)*(y<1.02)*(-.0020*line(l,.0015)+stitch(l-.006,y)+stitch(l+.006,y)) # szew boczny
    l=y-.80+ax*.3;u=(ax>.085)*band(d,-.03,.075,.002);h+=fr*u*(.0030*band(l,.0015,.0160)-.0024*line(l,.0014)+stitch(l-.0125,ax)) # kieszenie
    l=y-.865-.02*np.cos(d*30);u=band(ax,.045,.145,.0018);h+=bk*(y>.70)*u*(.0032*band(l,-.034,.0,.0014)-.0016*line(l,.0013)+stitch(l+.029,ax)) # patki z tyłu
    for y0,sg in((.585,1),(.385,-1)): l=y-y0-sg*.018*np.cos(np.clip(d/.07,-1,1)*1.6);h+=fr*(-.0021*line(l,.0016)+stitch(l-.0055,x)) # panel kolana
    for y0 in(.505,.470,.437): l=y-y0+.10*d*d/.07;h+=fr*band(d,-.055,.055,.004)*(-.0017*line(l,.0018))
    l=y-.250+.030*sstep(.0,-.9,out);h+=(.0016*sstep(.0012,-.0012,l)-.0016*line(l,.0014)+stitch(l+.0055,x+z)) # wzmocniony dół
    l=y-.178;h+=-.0014*line(l,.0013)+.0012*band(y,.160,.170);return h
def suit_h(P,N):
    x,y,z=P.T;ax=np.abs(x);X=np.c_[ax,y,z];fr=N[:,2]<0;ta=along(X,S,E);h=np.zeros(len(P));h+=fr*(y>.95)*(.0012*band(ax,-1,.007)-.0018*line(x,.0014))
    l=(ta-.05)*.32;h+=(ax>.12)*(y>1.2)*(-.0013*line(l,.0013));l=y-.95-.02*np.cos(x*12);h+=(ax<.25)*(-.0011*line(l,.0013));l=y-1.45;h+=.0014*sstep(-.001,.001,l)-.0012*line(l,.0013)
    for y0 in(.56,.40): l=y-y0;h+=fr*(y<.7)*(-.0011*line(l,.0013))
    l=y-.185;h+=-.0012*line(l,.0013);return h
