-- Styl światła projektu: realistyczny daje połysk, głębokie cienie i fakturę śniegu. Skrypt gry nie może go zmienić, więc ustawia go wysyłka.
local L = game:GetService("Lighting") :: any L.LightingStyle = Enum.LightingStyle.Realistic L.PrioritizeLightingQuality = true return `styl światła: {L.LightingStyle}, dokładne światło: {L.PrioritizeLightingQuality}`
