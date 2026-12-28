// No first frame before the view is known.
export async function open(stage, saved) {
  stage.hidden = true

  // where the creator has left the camera
  const view = await saved

  stage.look(view)
  stage.draw()
  stage.hidden = false
}
