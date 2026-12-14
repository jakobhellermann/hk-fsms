# thread_memory_scene_transition
# 1 location(s):
#   fsmtemplates_assets_areamemory.bundle (FsmTemplate)

fsm thread_memory_scene_transition {
  start Idle

  state Idle {
    on THREAD MEMORY BURST → Transition Scene
  }

  state Transition Scene {
    ScreenFader(startColour=(0, 0, 0, 0), endColour=(0, 0, 0, 1), duration=0)
    SetPlayerDataVariable(VariableName="currentArea", SetValue="")
    SetDeathRespawnMarker(Target=var "Set Respawn Marker")
    ClearHeroEffects()
    BeginSceneTransition(sceneName=var "Scene Name", entryGateName="door_wakeInMemory", entryDelay=0, visualization=ThreadMemory, preventCameraFadeOut=true)
  }

  var Scene Name: string = ""
  var Set Respawn Marker: gameObject = <null>
}
