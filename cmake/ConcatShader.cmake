# cmake -DHEADER=... -DBODY=... -DFOOTER=... -DOUT=... -P ConcatShader.cmake
file(READ "${HEADER}" header)
file(READ "${BODY}" body)
file(READ "${FOOTER}" footer)
file(WRITE "${OUT}" "${header}${body}${footer}")
