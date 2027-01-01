-- Ślady nart rysuje klient (view/Fx). Gra bierze stąd `Track` już przy wczytaniu, więc to pośrednik: prawdziwą wersję podstawia się przez `make`.
local Effects = { make = nil :: any } local NONE = {} NONE.__index = NONE
for _, k in { "add", "lift", "clear", "own", "imprint", "dispose" } do NONE[k] = function() end end
Effects.Track = { new = function(...) if Effects.make then return Effects.make(...) end return setmetatable({}, NONE) end, light = function() end }
return Effects
