# Wzorzec ciała (body.npz): strój przy ciele, głowa oraz wagi kości kurtki i spodni z pierwszej wersji modelu narciarza
import numpy as np
_B=np.load('body.npz')
def part(n): W=_B[n+'_W']/255.;return _B[n+'_P'].astype(float),_B[n+'_N']/127.,_B[n+'_F'].astype(int),W/W.sum(1,keepdims=True)
